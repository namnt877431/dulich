"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Navigation, Plus } from "lucide-react";
import { Linkified } from "@/components/prep/linkified";
import { AddExpenseDialog } from "@/components/expenses/add-expense-dialog";
import { SpendSummary } from "@/components/expenses/spend-summary";
import { EditTripDialog } from "@/components/trips/edit-trip-dialog";
import { OverviewMap } from "@/components/trips/overview-map";
import { ShareTripButton } from "@/components/trips/share-trip-button";
import { DialFace } from "@/components/trips/trip-dial";
import { useTrip } from "@/components/trips/trip-data";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { placeCategory } from "@/lib/constants/categories";
import { cn } from "@/lib/utils";
import { usePacking } from "@/lib/hooks/use-packing";
import type { ItineraryItem, PackingItem } from "@/lib/types/database";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { itemsFor, packingFor } from "@/lib/utils/packing";
import { computeMemberNetBalances } from "@/lib/utils/splitwise-settlements";
import { getDayDateLabel, getItemTimeStatus } from "@/lib/utils/time-status";
import { tripPhase } from "@/lib/utils/trip-countdown";
import { NOTE_SCOPES, noteIsOver } from "@/lib/utils/trip-notes";
import { addDaysToKey, formatDateKey, vnDateKey } from "@/lib/utils/vn-time";

/** Số lưu ý hiện trên Tổng quan, phần còn lại xem ở tab Chuẩn bị */
const MAX_NOTES = 3;
/** Số món đồ hiện trên Tổng quan, món chưa xếp đứng trước */
const MAX_PACKING = 4;
const MAX_DAYS = 8;
/** Gần hết chuyến vẫn hiện ít nhất chừng này ngày */
const MIN_DAYS = 4;

/** Điện thoại: nút tròn chỉ có biểu tượng. Từ md: kèm chữ. */
const headerButton =
  "glass-lens inline-flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold disabled:opacity-60 max-md:size-11 md:px-5 [&_svg]:size-4";

type Phase = ReturnType<typeof tripPhase>["phase"];

/**
 * Thứ tự trên điện thoại theo việc cần nhất lúc đó. Từ lg chia hai cột nên không dùng tới.
 * Trước chuyến: việc cần làm. Đang đi: điểm kế tiếp. Đã về: tiền còn nợ nhau.
 */
const ORDER: Record<Phase, Record<"next" | "map" | "notes" | "money" | "days", string>> = {
  upcoming: {
    notes: "max-lg:order-1",
    next: "max-lg:order-2",
    map: "max-lg:order-3",
    money: "max-lg:order-4",
    days: "max-lg:order-5",
  },
  active: {
    next: "max-lg:order-1",
    map: "max-lg:order-2",
    notes: "max-lg:order-3",
    money: "max-lg:order-4",
    days: "max-lg:order-5",
  },
  past: {
    money: "max-lg:order-1",
    map: "max-lg:order-2",
    next: "max-lg:order-3",
    days: "max-lg:order-4",
    notes: "max-lg:order-5",
  },
};

/** Trang đầu của chuyến: trả lời "cần nhớ gì, tiếp theo tới đâu, hết bao nhiêu". */
export function TripOverview() {
  const { tripId, trip, members, items, expenses, me, now, canEdit } = useTrip();
  const phase = tripPhase(trip.start_date, trip.end_date, now);
  const order = ORDER[phase.phase];

  return (
    <div className="mx-auto max-w-5xl space-y-2.5 sm:space-y-6">
      {/* Điện thoại: một hàng, tên chuyến đã có trên thanh đầu trang. Từ md: tiêu đề lớn. */}
      <header className="flex items-center gap-3 md:grid md:grid-cols-[minmax(0,1fr)_auto] md:gap-x-8 md:gap-y-4">
        {phase.phase !== "past" ? (
          <div className="glass-lens relative grid aspect-square w-16 shrink-0 place-items-center rounded-full md:col-start-2 md:row-span-2 md:row-start-1 md:w-48">
            <DialFace phase={phase} size="mini" />
          </div>
        ) : null}
        <div className="min-w-0 flex-1 md:col-start-1 md:row-start-1 md:self-end">
          <h1 className="brutal-heading text-balance break-words text-5xl leading-[1.1] max-md:sr-only">
            {trip.name}
          </h1>
          <p className="whitespace-nowrap font-semibold tabular-nums md:mt-3 md:text-lg md:font-normal">
            {/* Cùng năm thì chỉ ghi năm một lần để nằm gọn một dòng */}
            {formatDateKey(trip.start_date).slice(
              0,
              trip.start_date.slice(0, 4) === trip.end_date.slice(0, 4) ? 5 : 10
            )}{" "}
            đến {formatDateKey(trip.end_date).slice(0, 5)}
            {/* Máy hẹp không đủ chỗ cho năm cạnh hai nút */}
            <span className="max-[430px]:sr-only">{formatDateKey(trip.end_date).slice(5)}</span>
          </p>
          <p className="line-clamp-1 text-sm text-[#123640]/80 md:max-w-[60ch] md:text-base">
            {phase.length} ngày, {members.length} người
            {trip.description ? `. ${trip.description}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 md:col-start-1 md:row-start-2 md:gap-3 md:self-start">
          <Link
            href={`/trips/${tripId}/members`}
            className="glass-lens flex min-h-11 items-center gap-2 rounded-full py-1 pl-1.5 pr-3.5 text-sm font-semibold max-md:hidden"
          >
            <span className="flex">
              {members.slice(0, 5).map((m, i) => (
                <Avatar key={m.id} className={cn("ring-2 ring-white", i > 0 && "-ml-2")}>
                  {m.profiles.avatar_url ? <AvatarImage src={m.profiles.avatar_url} /> : null}
                  <AvatarFallback className="bg-[#FFE3CB] text-xs font-semibold text-[#123640]">
                    {m.profiles.display_name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              ))}
            </span>
            {members.length === 1 ? "Rủ thêm bạn" : `${members.length} người`}
          </Link>
          <ShareTripButton tripId={tripId} label={<span className="max-md:sr-only">Chia sẻ</span>} className={headerButton} />
          {canEdit ? <EditTripDialog className={headerButton} /> : null}
        </div>
      </header>

      {/* Dưới lg hai cột tan ra (contents) để các khối xếp xen kẽ theo ORDER */}
      <div className="flex flex-col gap-2.5 sm:gap-5 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-6">
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          <NextUp className={order.next} items={items} startDate={trip.start_date} now={now} />
          <OverviewMap className={order.map} />
          <Days className={order.days} />
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          {phase.phase !== "past" ? (
            <Reminders className={order.notes} departed={phase.phase === "active"} />
          ) : null}
          <Spending
            className={order.money}
            balance={
              trip.expense_mode === "common_fund"
                ? 0
                : (computeMemberNetBalances(expenses, members).find((b) => b.userId === me.id)
                    ?.balance ?? 0)
            }
          />
        </div>
      </div>
    </div>
  );
}

function NextUp({
  items,
  startDate,
  now,
  className,
}: {
  items: ItineraryItem[];
  startDate: string;
  now: number;
  className?: string;
}) {
  const { tripId, trip, canEdit } = useTrip();
  const queue = useMemo(() => {
    const status = (i: ItineraryItem) =>
      getItemTimeStatus(i.day_number, i.start_time, i.end_time, startDate, now);
    const sorted = [...items].sort(
      (a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order
    );
    return [
      ...sorted.filter((i) => status(i) === "active").map((item) => ({ item, active: true })),
      ...sorted.filter((i) => status(i) === "upcoming").map((item) => ({ item, active: false })),
    ];
  }, [items, startDate, now]);

  if (queue.length === 0) {
    const empty = items.length === 0;
    // Đang đi mà các ngày tới chưa có gì: mời lên kế hoạch thay vì báo "đã hết"
    const phase = tripPhase(trip.start_date, trip.end_date, now);
    const freeFrom = Math.max(phase.phase === "active" ? phase.days : 1, ...items.map((i) => i.day_number)) + 1;
    const freeDays = phase.phase === "active" && !empty ? phase.length - freeFrom + 1 : 0;
    if (freeDays > 0) {
      return (
        <section className={cn("brutal-card flex items-center justify-between gap-3 px-4 py-3 sm:p-5", className)}>
          <div>
            <h2 className="brutal-heading text-lg leading-tight sm:text-xl">
              {freeDays === 1 ? "Ngày cuối còn trống" : `${freeDays} ngày tới còn trống`}
            </h2>
            <p className="mt-0.5 text-sm text-[#123640]/80">
              {getDayDateLabel(freeFrom, startDate).slice(0, -5)}, đã đi hết {items.length} nơi
            </p>
          </div>
          <Link
            href={`/trips/${tripId}/itinerary#ngay-${freeFrom}`}
            className="brutal-btn-lime min-h-11 shrink-0 gap-1.5 px-4 text-sm"
          >
            {canEdit ? "Lên kế hoạch" : "Xem lịch"}
          </Link>
        </section>
      );
    }
    return (
      <section className={cn("brutal-card flex items-center justify-between gap-3 px-4 py-3 sm:p-5", className)}>
        <div>
          <h2 className="brutal-heading text-lg leading-tight sm:text-xl">
            {empty ? "Chưa có lịch trình" : "Đã đi hết lịch trình"}
          </h2>
          <p className="mt-0.5 text-sm text-[#123640]/80">
            {empty
              ? "Thêm nơi muốn đến, cả nhóm thấy ngay."
              : `Cả nhóm đã ghé ${items.length} nơi trong chuyến này.`}
          </p>
        </div>
        <Link
          href={`/trips/${tripId}/itinerary`}
          className="brutal-btn-lime min-h-11 shrink-0 gap-1.5 px-4 text-sm"
        >
          {empty && canEdit ? (
            <>
              <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              Thêm
            </>
          ) : (
            "Xem lịch"
          )}
        </Link>
      </section>
    );
  }

  const [{ item, active }, ...others] = queue;
  // Các ngày khác đã có ở "Từng ngày"
  const rest = others.filter((o) => o.item.day_number === item.day_number);
  const departed = vnDateKey(now) >= startDate;
  const category = placeCategory(item.category);
  const Icon = category.icon;
  const href = googleMapsNavigationHref(item.google_maps_url, item.latitude, item.longitude);

  return (
    <section className={cn("brutal-card flex flex-col px-4 py-3 sm:p-5", className)}>
      <div className="flex items-center gap-3 sm:gap-4">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-full sm:size-12", category.bg)}>
          <Icon className="size-6" strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm text-[#123640]/80">
            {active ? "Đang diễn ra" : departed ? "Tiếp theo" : "Điểm đầu tiên"}
          </h2>
          <p className="brutal-heading line-clamp-2 break-words text-lg leading-tight sm:text-2xl">{item.title}</p>
          <p className="line-clamp-2 text-sm text-[#123640]/80">
            {item.start_time ? (
              <strong className="font-semibold tabular-nums text-[#123640]">
                {item.start_time.slice(0, 5)}
                {item.end_time ? ` đến ${item.end_time.slice(0, 5)}` : ""},{" "}
              </strong>
            ) : null}
            {getDayDateLabel(item.day_number, startDate).slice(0, -5)}
            {item.location_name ? `, ${item.location_name}` : ""}
          </p>
        </div>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="brutal-btn-lime min-h-11 shrink-0 gap-1.5 px-4 text-sm"
          >
            <Navigation className="size-4" strokeWidth={2} aria-hidden />
            Chỉ đường
          </a>
        ) : null}
      </div>

      {rest.length > 0 ? (
        <ul className="mt-3 divide-y divide-[#123640]/10 border-t border-[#123640]/10">
          {rest.slice(0, 3).map(({ item: next }) => (
            <li key={next.id} className="flex items-baseline gap-3 py-2 text-sm">
              <span className="w-14 shrink-0 font-semibold tabular-nums">
                {next.start_time ? next.start_time.slice(0, 5) : "Sau đó"}
              </span>
              <span className="min-w-0 flex-1 truncate">{next.title}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Spending({ balance, className }: { balance: number; className?: string }) {
  const { tripId, trip, members, me, expenses, canEdit, refresh } = useTrip();
  const fund = trip.expense_mode === "common_fund" ? Number(trip.common_fund_initial ?? 0) : 0;
  const empty = expenses.length === 0 && fund === 0;
  return (
    <section className={cn("sun-card flex items-center gap-3 px-4 py-3 sm:p-5", className)}>
      <Link href={`/trips/${tripId}/expenses`} className="flex min-h-11 min-w-0 flex-1 items-center">
        <SpendSummary label="Chi phí" expenses={expenses} balance={balance} fund={fund} />
      </Link>
      {canEdit ? (
        <AddExpenseDialog
          tripId={tripId}
          members={members}
          expenseMode={trip.expense_mode}
          currentUserId={me.id}
          onAdded={() => void refresh("expenses")}
        >
          <button
            aria-label="Thêm chi phí"
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white/90 text-sm font-semibold text-[#123640] transition-colors hover:bg-white",
              empty ? "px-4" : "size-11"
            )}
          >
            <Plus className="size-5" strokeWidth={2.2} aria-hidden />
            {empty ? "Thêm" : null}
          </button>
        </AddExpenseDialog>
      ) : null}
    </section>
  );
}

const sectionLink =
  "-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[#9E340A] transition-colors hover:bg-white/60 sm:-my-2";

/** Lưu ý còn hiệu lực và đồ mình cần mang, đánh dấu được ngay tại đây. */
function Reminders({ departed, className }: { departed: boolean; className?: string }) {
  const { tripId, packing, notes, me, canEdit } = useTrip();
  const left = packingFor(packing, me.id).left;
  // Đã lên đường thì chỉ nhắc khi còn món chưa xếp
  const [nagged] = useState(left > 0);
  const showPacking = departed ? left > 0 || (nagged && packing.length > 0) : packing.length > 0 || canEdit;
  const live = notes.filter((n) => !noteIsOver(n, departed));
  const shown = live.slice(0, MAX_NOTES);
  const showNotes = live.length > 0 || canEdit;
  if (!showPacking && !showNotes) return null;

  return (
    <section className={cn("brutal-card px-4 pb-3 pt-1.5 sm:p-5", className)}>
      {showNotes ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <h2 className="brutal-heading text-lg">Lưu ý</h2>
            <Link href={`/trips/${tripId}/prep?xem=luu-y`} className={sectionLink}>
              {live.length > shown.length || !canEdit ? (
                `Xem cả ${live.length}`
              ) : (
                <>
                  <Plus className="size-4" strokeWidth={2.5} aria-hidden />
                  Thêm<span className="sr-only"> lưu ý</span>
                </>
              )}
            </Link>
          </div>
          {live.length === 0 ? (
            <p className="text-sm text-[#123640]/80">Giờ nhận phòng, số tài xế, điều cả nhóm cần nhớ</p>
          ) : (
            <ul className="space-y-1.5 sm:mt-2">
              {shown.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    "rounded-xl px-3 py-1.5 text-sm leading-snug",
                    n.scope === "before" ? "bg-[#FFD9B8]/80" : "bg-[#D3F3EE]/85"
                  )}
                >
                  <p className="line-clamp-2 break-words">
                    {/* Đã khởi hành thì chỉ còn một loại, khỏi ghi nhãn */}
                    {departed ? null : (
                      <span className="mr-1.5 text-xs font-semibold text-[#123640]/80">
                        {NOTE_SCOPES.find((s) => s.id === n.scope)?.label}:
                      </span>
                    )}
                    <Linkified text={n.body} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
      {showPacking ? (
        <Packing className={showNotes ? "mt-2.5 border-t border-[#123640]/10 pt-0.5 sm:mt-4 sm:pt-4" : undefined} />
      ) : null}
    </section>
  );
}

function Packing({ className }: { className?: string }) {
  const { tripId, packing, me, canEdit } = useTrip();
  const { packed, toggle, error } = usePacking();
  const mine = itemsFor(packing, me.id);
  // Món chưa xếp lúc mở trang đứng trước và giữ chỗ khi vừa đánh dấu, để không nhảy dưới ngón tay
  const [first] = useState(() => new Set(mine.filter((i) => !packed(i)).map((i) => i.id)));
  const ahead = (i: PackingItem) => (first.has(i.id) || !packed(i) ? 0 : 1);
  const shown = [...mine].sort((a, b) => ahead(a) - ahead(b)).slice(0, MAX_PACKING);

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="brutal-heading text-lg">
          Đồ cần mang
          {mine.length > 0 ? (
            <span className="ml-2 text-sm font-normal tabular-nums text-[#123640]/80 [font-family:var(--font-sans)]">
              đã xếp {mine.filter(packed).length}/{mine.length}
            </span>
          ) : null}
        </h2>
        <Link href={`/trips/${tripId}/prep`} className={sectionLink}>
          {packing.length > shown.length || !canEdit ? (
            `Xem cả ${packing.length}`
          ) : (
            <>
              <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              Thêm<span className="sr-only"> đồ cần mang</span>
            </>
          )}
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-[#123640]/80">
          {packing.length > 0 ? "Bạn chưa được giao món nào" : "Giấy tờ, sạc, thuốc, quần áo"}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 sm:mt-1">
          {shown.map((item) => {
            const done = packed(item);
            return (
              <li key={item.id} className="min-w-0">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={done}
                  onClick={() => void toggle(item)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-xl text-left text-sm"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors",
                      done ? "border-[#D64C15] bg-[#D64C15] text-white" : "border-[#123640]/35 bg-white/60"
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : null}
                  </span>
                  <span
                    className={cn(
                      "line-clamp-2 min-w-0 break-words font-medium leading-tight",
                      done && "text-[#123640]/70"
                    )}
                  >
                    {item.title}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error ? (
        <p role="alert" className="mt-1 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Lịch gọn, mỗi ngày một dòng, tối đa tám ngày. */
function Days({ className }: { className?: string }) {
  const { tripId, trip, items, now } = useTrip();
  const phase = tripPhase(trip.start_date, trip.end_date, now);
  const today = vnDateKey(now);
  const lastDay = Math.max(phase.length, 1, ...items.map((i) => i.day_number));
  // Đang đi thì bắt đầu từ hôm nay: ngày đã qua xem ở tab Lịch trình
  const first =
    phase.phase === "active" ? Math.max(1, Math.min(phase.days, lastDay - MIN_DAYS + 1)) : 1;
  const count = Math.min(MAX_DAYS, lastDay - first + 1);

  return (
    <section className={cn("brutal-card overflow-hidden pt-2.5 sm:pt-5", className)}>
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5">
        <h2 className="brutal-heading text-lg">Từng ngày</h2>
        {lastDay > count ? (
          <Link
            href={`/trips/${tripId}/itinerary`}
            className="-my-2 inline-flex min-h-11 items-center text-sm font-semibold text-[#9E340A] underline underline-offset-2"
          >
            Xem cả {lastDay} ngày
          </Link>
        ) : null}
      </div>
      {/* Dưới lg xếp hai cột, đọc từ trái sang phải */}
      <ol className="mt-1 grid grid-cols-2 pb-1.5 lg:grid-cols-1">
        {Array.from({ length: count }, (_, i) => first + i).map((day) => {
          const key = addDaysToKey(trip.start_date, day - 1);
          const list = items
            .filter((i) => i.day_number === day)
            .sort((a, b) => a.sort_order - b.sort_order);
          const isToday = key === today;
          const [weekday] = getDayDateLabel(day, trip.start_date).split(",");
          return (
            <li key={day} className="min-w-0 border-t border-[#123640]/10 max-lg:even:border-l">
              <Link
                href={`/trips/${tripId}/itinerary#ngay-${day}`}
                className={cn(
                  "flex min-h-12 items-center gap-2.5 px-4 py-1 transition-colors hover:bg-white/45 sm:px-5 lg:min-h-11",
                  isToday && "bg-white/60",
                  key < today && "text-[#123640]/75"
                )}
              >
                <span
                  className={cn(
                    "brutal-heading w-7 shrink-0 text-xl tabular-nums",
                    isToday && "!text-[#B93C0A]"
                  )}
                >
                  {key.slice(8)}
                </span>
                <span className="min-w-0 flex-1 text-sm leading-tight lg:flex lg:gap-3">
                  <span className="block text-xs text-[#123640]/80 lg:w-16 lg:shrink-0 lg:text-sm">
                    {isToday ? "Hôm nay" : weekday}
                  </span>
                  {list.length === 0 ? (
                    <span className="block text-[#123640]/70">Còn trống</span>
                  ) : (
                    <span className="flex min-w-0 gap-1 font-medium">
                      <span className="truncate lg:hidden">{list[0].title}</span>
                      {list.length > 1 ? (
                        <span className="shrink-0 lg:hidden" aria-label={`và ${list.length - 1} nơi nữa`}>
                          +{list.length - 1}
                        </span>
                      ) : null}
                      <span className="line-clamp-1 max-lg:hidden">
                        {list.map((i) => i.title).join(", ")}
                      </span>
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
