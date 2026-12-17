import "server-only";
import { getSql } from "@/lib/server/db";
import type {
  Expense,
  ExpenseSplit,
  ExpenseWithSplits,
  ItineraryItem,
  PackingItem,
  Profile,
  Trip,
  TripMember,
  TripNote,
  TripWithMembers,
} from "@/lib/types/database";

/**
 * Truy vấn đọc dùng chung. KHÔNG tự kiểm tra quyền: nơi gọi phải kiểm tra trước
 * (src/lib/server/authz.ts), hoặc đã xác thực link chia sẻ.
 * Kết quả có cùng hình dạng với các select lồng nhau của Supabase trước đây.
 */

export type MemberWithProfile = TripMember & { profiles: Profile };

async function profilesByIds(ids: string[]): Promise<Map<string, Profile>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const rows = await getSql()<Profile[]>`
    select p.id, p.email, p.display_name, p.avatar_url, p.created_at
    from profiles p where p.id = any(${unique}::uuid[])
  `;
  return new Map(rows.map((p) => [p.id, p]));
}

export async function getTrip(tripId: string): Promise<Trip | null> {
  const rows = await getSql()<Trip[]>`select * from trips where id = ${tripId}`;
  return rows[0] ?? null;
}

export async function listMembers(tripId: string): Promise<MemberWithProfile[]> {
  const rows = await getSql()<
    (Omit<TripMember, "id"> & Omit<Profile, "id" | "created_at"> & {
      member_id: string;
      profile_created_at: string;
    })[]
  >`
    select m.id as member_id, m.trip_id, m.user_id, m.role, m.joined_at,
           p.email, p.display_name, p.avatar_url, p.created_at as profile_created_at
    from trip_members m
    join profiles p on p.id = m.user_id
    where m.trip_id = ${tripId}
    order by m.joined_at asc, m.id asc
  `;
  return rows.map((r) => ({
    id: r.member_id,
    trip_id: r.trip_id,
    user_id: r.user_id,
    role: r.role,
    joined_at: r.joined_at,
    profiles: {
      id: r.user_id,
      email: r.email,
      display_name: r.display_name,
      avatar_url: r.avatar_url,
      created_at: r.profile_created_at,
    },
  }));
}

export async function getTripWithMembers(tripId: string): Promise<TripWithMembers | null> {
  const trip = await getTrip(tripId);
  if (!trip) return null;
  return { ...trip, trip_members: await listMembers(tripId) };
}

/** Các chuyến người dùng là thành viên hoặc đã tạo, mới nhất trước. */
export async function listTripsForUser(userId: string): Promise<TripWithMembers[]> {
  const sql = getSql();
  const trips = await sql<Trip[]>`
    select t.* from trips t
    where t.created_by = ${userId}
       or exists (select 1 from trip_members m where m.trip_id = t.id and m.user_id = ${userId})
    order by t.created_at desc
  `;
  if (trips.length === 0) return [];
  const members = await Promise.all(trips.map((t) => listMembers(t.id)));
  return trips.map((t, i) => ({ ...t, trip_members: members[i] }));
}

export async function listItinerary(tripId: string): Promise<ItineraryItem[]> {
  return getSql()<ItineraryItem[]>`
    select * from itinerary_items
    where trip_id = ${tripId}
    order by day_number asc, sort_order asc
  `;
}

export type TripPrep = { packing: PackingItem[]; notes: TripNote[] };

/** Đồ cần mang và lưu ý. Lưu ý trước khi đi đứng trước. */
export async function listPrep(tripId: string): Promise<TripPrep> {
  const sql = getSql();
  const [packing, notes] = await Promise.all([
    sql<PackingItem[]>`
      select i.*, coalesce(
        array_agg(c.user_id::text) filter (where c.user_id is not null), '{}'
      ) as checked_by
      from packing_items i
      left join packing_checks c on c.item_id = i.id
      where i.trip_id = ${tripId}
      group by i.id
      order by i.created_at asc, i.id asc
    `,
    sql<TripNote[]>`
      select * from trip_notes where trip_id = ${tripId}
      order by scope asc, created_at desc
    `,
  ]);
  return { packing: [...packing], notes: [...notes] };
}

/** Chi phí kèm người trả (profiles) và các phần chia (expense_splits[].profiles). */
export async function listExpensesWithSplits(tripId: string): Promise<ExpenseWithSplits[]> {
  const sql = getSql();
  const expenses = await sql<Expense[]>`
    select * from expenses where trip_id = ${tripId} order by created_at desc, id asc
  `;
  if (expenses.length === 0) return [];
  const splits = await sql<ExpenseSplit[]>`
    select s.* from expense_splits s
    where s.expense_id = any(${expenses.map((e) => e.id)}::uuid[])
    order by s.id asc
  `;
  const profiles = await profilesByIds([
    ...expenses.map((e) => e.payer_id),
    ...splits.map((s) => s.user_id),
  ]);
  const splitsByExpense = new Map<string, ExpenseWithSplits["expense_splits"]>();
  for (const s of splits) {
    const p = profiles.get(s.user_id);
    if (!p) continue;
    const list = splitsByExpense.get(s.expense_id) ?? [];
    list.push({ ...s, profiles: p });
    splitsByExpense.set(s.expense_id, list);
  }
  return expenses.flatMap((e) => {
    const payer = profiles.get(e.payer_id);
    if (!payer) return [];
    return [{ ...e, profiles: payer, expense_splits: splitsByExpense.get(e.id) ?? [] }];
  });
}
