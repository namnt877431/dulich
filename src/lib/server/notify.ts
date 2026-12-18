import "server-only";
import { getSql } from "@/lib/server/db";
import { pushEnabled, sendPush } from "@/lib/server/push";
import { formatShortVND } from "@/lib/utils/money";
import { addDaysToKey, vnDateKey } from "@/lib/utils/vn-time";

/** Ai đó vừa thêm lưu ý hay món đồ: chờ một chút để gom thành một thông báo. */
const GATHER_MS = Number(process.env.NOTIFY_GATHER_MS) || 90_000;

type Pending = { notes: string[]; items: string[]; timer: ReturnType<typeof setTimeout> };
const g = globalThis as unknown as {
  __dulichPrepNotice?: Map<string, Pending>;
  __dulichReminderLoop?: ReturnType<typeof setInterval>;
};
const pending = (g.__dulichPrepNotice ??= new Map());

const short = (text: string, max = 110) => {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};
const list = (names: string[], max = 3) =>
  names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} và ${names.length - max} món nữa`;

export function noticePrep(tripId: string, actorId: string, added: { notes?: string[]; items?: string[] }) {
  if (!pushEnabled()) return;
  const key = `${tripId}:${actorId}`;
  const p = pending.get(key) ?? { notes: [], items: [], timer: setTimeout(() => void flush(key, tripId, actorId), GATHER_MS) };
  p.notes.push(...(added.notes ?? []));
  p.items.push(...(added.items ?? []));
  pending.set(key, p);
}

async function flush(key: string, tripId: string, actorId: string) {
  const p = pending.get(key);
  pending.delete(key);
  if (!p || (p.notes.length === 0 && p.items.length === 0)) return;
  try {
    const sql = getSql();
    const [trip] = await sql<{ name: string; actor: string }[]>`
      select t.name, coalesce((select display_name from profiles where id = ${actorId}), 'Ai đó') as actor
      from trips t where t.id = ${tripId}
    `;
    if (!trip) return;
    const others = await sql<{ user_id: string }[]>`
      select user_id from trip_members where trip_id = ${tripId} and user_id <> ${actorId}
    `;
    const parts: string[] = [];
    if (p.notes.length === 1) parts.push(`lưu ý: ${short(p.notes[0])}`);
    else if (p.notes.length > 1) parts.push(`${p.notes.length} lưu ý`);
    if (p.items.length > 0) parts.push(`${p.items.length} món đồ cần mang: ${list(p.items)}`);
    await sendPush(
      others.map((o) => o.user_id),
      "prep",
      {
        title: trip.name,
        body: `${trip.actor} thêm ${parts.join(" và ")}`,
        url: `/trips/${tripId}/prep${p.items.length === 0 ? "?xem=luu-y" : ""}`,
        tag: `prep-${tripId}`,
      }
    );
  } catch (err) {
    console.warn("[notify] prep", (err as Error).message);
  }
}

/** Gọi trước khi đánh dấu đã trả: báo cho bên còn lại của từng khoản. */
export async function noticePaid(splitIds: string[], actorId: string) {
  if (!pushEnabled() || splitIds.length === 0) return;
  try {
    const sql = getSql();
    const rows = await sql<
      { trip_id: string; trip: string; debtor: string; debtor_name: string; payee: string; payee_name: string; amount: string }[]
    >`
      select e.trip_id, t.name as trip, s.user_id as debtor, d.display_name as debtor_name,
             e.payer_id as payee, p.display_name as payee_name, sum(s.amount) as amount
      from expense_splits s
      join expenses e on e.id = s.expense_id
      join trips t on t.id = e.trip_id
      join profiles d on d.id = s.user_id
      join profiles p on p.id = e.payer_id
      where s.id = any(${splitIds}::uuid[]) and not s.is_settled and s.user_id <> e.payer_id
      group by e.trip_id, t.name, s.user_id, d.display_name, e.payer_id, p.display_name
    `;
    // Hai người nợ qua lại thì "Trả hết" gạch cả hai chiều: gộp thành phần chênh lệch, một tin mỗi cặp.
    const pairs = new Map<string, { trip_id: string; trip: string; a: string; aName: string; b: string; bName: string; net: number }>();
    for (const r of rows) {
      const [a, aName, b, bName, sign] =
        r.debtor < r.payee
          ? [r.debtor, r.debtor_name, r.payee, r.payee_name, 1]
          : [r.payee, r.payee_name, r.debtor, r.debtor_name, -1];
      const key = `${r.trip_id}:${a}:${b}`;
      const p = pairs.get(key) ?? { trip_id: r.trip_id, trip: r.trip, a, aName, b, bName, net: 0 };
      p.net += sign * Number(r.amount); // dương: a trả b
      pairs.set(key, p);
    }
    await Promise.all(
      [...pairs.values()]
        .filter((p) => Math.abs(p.net) >= 1)
        .map((p) => {
          const [debtor, debtorName, payee, payeeName] =
            p.net > 0 ? [p.a, p.aName, p.b, p.bName] : [p.b, p.bName, p.a, p.aName];
          const money = formatShortVND(Math.abs(p.net));
          const url = `/trips/${p.trip_id}/expenses`;
          const tag = `paid-${p.trip_id}-${debtor}-${payee}`;
          const toPayee = { title: p.trip, body: `${debtorName} đã trả bạn ${money}`, url, tag };
          const toDebtor = { title: p.trip, body: `${payeeName} đã nhận ${money} bạn trả`, url, tag };
          // Người nhận tự xác nhận: báo người trả. Người trả bấm: báo người nhận. Người khác bấm hộ: báo cả hai.
          if (actorId === payee) return sendPush([debtor], "paid", toDebtor);
          if (actorId === debtor) return sendPush([payee], "paid", toPayee);
          return Promise.all([sendPush([payee], "paid", toPayee), sendPush([debtor], "paid", toDebtor)]);
        })
    );
  } catch (err) {
    console.warn("[notify] paid", (err as Error).message);
  }
}

/** Ghi nhật ký trước khi gửi: lỡ chạy lại trong cùng ngày cũng không gửi trùng. */
async function firstTime(tripId: string, userId: string, kind: string, today: string) {
  const rows = await getSql()`
    insert into notify_log (trip_id, user_id, kind, sent_on) values (${tripId}, ${userId}, ${kind}, ${today})
    on conflict do nothing returning 1
  `;
  return rows.length > 0;
}

/** 20:00 hôm trước và 3 ngày trước khi đi. */
async function remindBefore(today: string) {
  const sql = getSql();
  const trips = await sql<{ id: string; name: string; start_date: string; end_date: string }[]>`
    select id, name, start_date::text, end_date::text from trips
    where start_date in (${addDaysToKey(today, 1)}::date, ${addDaysToKey(today, 3)}::date)
  `;
  for (const trip of trips) {
    const tomorrow = trip.start_date === addDaysToKey(today, 1);
    const length =
      Math.round((Date.parse(trip.end_date) - Date.parse(trip.start_date)) / 86_400_000) + 1;
    const days = await sql<{ day_number: number; title: string; start_time: string | null }[]>`
      select distinct on (day_number) day_number, title, start_time::text
      from itinerary_items where trip_id = ${trip.id}
      order by day_number, sort_order
    `;
    const planned = new Set(days.map((d) => d.day_number));
    const empty = Array.from({ length }, (_, i) => i + 1).filter((d) => !planned.has(d)).length;
    const first = days.find((d) => d.day_number === 1);
    const members = await sql<{ user_id: string; role: string; left: number }[]>`
      select m.user_id, m.role, (
        select count(*)::int from packing_items i
        where i.trip_id = m.trip_id and (i.kind = 'each' or i.assignee_id = m.user_id)
          and not exists (
            select 1 from packing_checks c
            where c.item_id = i.id and (i.kind = 'shared' or c.user_id = m.user_id)
          )
      ) as left
      from trip_members m where m.trip_id = ${trip.id}
    `;
    for (const m of members) {
      const lines: string[] = [];
      if (tomorrow && first) {
        lines.push(`Điểm đầu tiên: ${first.title}${first.start_time ? ` lúc ${first.start_time.slice(0, 5)}` : ""}`);
      }
      const canPlan = m.role !== "viewer" && empty > 0;
      if (canPlan) lines.push(empty === length ? "Lịch trình còn trống" : `${empty} ngày chưa có lịch`);
      if (m.left > 0) lines.push(`Bạn còn ${m.left} món chưa xếp`);
      // 3 ngày trước chỉ nhắc khi còn việc phải làm
      if (!tomorrow && !canPlan && m.left === 0) continue;
      if (lines.length === 0) lines.push("Xem lại lịch trình và đồ cần mang nhé");
      if (!(await firstTime(trip.id, m.user_id, tomorrow ? "trip-1" : "trip-3", today))) continue;
      await sendPush([m.user_id], "trip", {
        title: tomorrow ? `Mai đi ${trip.name}` : `Còn 3 ngày nữa đi ${trip.name}`,
        body: lines.join(". "),
        url: m.left > 0 ? `/trips/${trip.id}/prep` : canPlan ? `/trips/${trip.id}/itinerary` : `/trips/${trip.id}`,
        tag: `trip-${trip.id}`,
      });
    }
  }
}

/** 9:00 sáng hôm sau ngày về: ai còn phải trả hay nhận lại bao nhiêu. */
async function remindMoney(today: string) {
  const sql = getSql();
  const trips = await sql<{ id: string; name: string; expense_mode: string; fund: string }[]>`
    select id, name, expense_mode, common_fund_initial as fund from trips
    where end_date = ${addDaysToKey(today, -1)}::date
  `;
  for (const trip of trips) {
    const url = `/trips/${trip.id}/expenses`;
    const tag = `money-${trip.id}`;
    if (trip.expense_mode === "common_fund") {
      const [{ spent }] = await sql<{ spent: string }[]>`
        select coalesce(sum(amount), 0) as spent from expenses where trip_id = ${trip.id}
      `;
      if (Number(spent) === 0) continue;
      const left = Number(trip.fund) - Number(spent);
      const members = await sql<{ user_id: string }[]>`select user_id from trip_members where trip_id = ${trip.id}`;
      for (const m of members) {
        if (!(await firstTime(trip.id, m.user_id, "money", today))) continue;
        await sendPush([m.user_id], "money", {
          title: `Tổng kết ${trip.name}`,
          body: `Đã chi ${formatShortVND(Number(spent))} từ quỹ, ${left < 0 ? `thiếu ${formatShortVND(-left)}, cả nhóm cần góp thêm` : `còn ${formatShortVND(left)}`}`,
          url,
          tag,
        });
      }
      continue;
    }
    // Nợ chưa trả giữa từng cặp người
    const debts = await sql<{ debtor: string; payee: string; amount: string }[]>`
      select s.user_id as debtor, e.payer_id as payee, sum(s.amount) as amount
      from expense_splits s join expenses e on e.id = s.expense_id
      where e.trip_id = ${trip.id} and not s.is_settled and s.user_id <> e.payer_id
      group by s.user_id, e.payer_id
    `;
    const names = new Map(
      (await sql<{ id: string; display_name: string }[]>`
        select p.id, p.display_name from trip_members m join profiles p on p.id = m.user_id
        where m.trip_id = ${trip.id}
      `).map((p) => [p.id, p.display_name])
    );
    const net = new Map<string, Map<string, number>>();
    const add = (a: string, b: string, n: number) => {
      const row = net.get(a) ?? new Map<string, number>();
      row.set(b, (row.get(b) ?? 0) + n);
      net.set(a, row);
    };
    for (const d of debts) {
      add(d.debtor, d.payee, -Number(d.amount));
      add(d.payee, d.debtor, Number(d.amount));
    }
    for (const [userId, row] of net) {
      const pay = [...row].filter(([, n]) => n < -0.5).sort((a, b) => a[1] - b[1]);
      const get = [...row].filter(([, n]) => n > 0.5).sort((a, b) => b[1] - a[1]);
      if (pay.length === 0 && get.length === 0) continue;
      const who = (id: string) => names.get(id) ?? "một người";
      const lines: string[] = [];
      if (pay.length > 0) lines.push(`Bạn cần trả ${pay.slice(0, 3).map(([id, n]) => `${who(id)} ${formatShortVND(-n)}`).join(", ")}`);
      if (get.length > 0) lines.push(`${get.slice(0, 3).map(([id, n]) => `${who(id)} ${formatShortVND(n)}`).join(", ")} cần trả bạn`);
      if (!(await firstTime(trip.id, userId, "money", today))) continue;
      await sendPush([userId], "money", { title: `Tổng kết tiền ${trip.name}`, body: lines.join(". "), url, tag });
    }
  }
}

/** Chạy mỗi 5 phút trong tiến trình server (xem src/instrumentation.ts). */
export async function reminderTick(now = Date.now()) {
  if (!pushEnabled()) return;
  const today = vnDateKey(now);
  // NOTIFY_TEST_HOUR: chỉ để thử trên máy, giả làm giờ khác trong ngày
  const hour = Number(process.env.NOTIFY_TEST_HOUR || new Date(now + 7 * 3_600_000).getUTCHours());
  try {
    if (hour >= 20 && hour < 23) await remindBefore(today);
    if (hour >= 9 && hour < 12) await remindMoney(today);
  } catch (err) {
    console.warn("[notify] nhắc theo giờ", (err as Error).message);
  }
}

export function startReminderLoop() {
  if (g.__dulichReminderLoop || !pushEnabled()) return;
  const every = Number(process.env.NOTIFY_TICK_MS) || 5 * 60_000;
  g.__dulichReminderLoop = setInterval(() => void reminderTick(), every);
  setTimeout(() => void reminderTick(), Math.min(every, 30_000));
  console.log("[notify] đã bật nhắc theo giờ");
}
