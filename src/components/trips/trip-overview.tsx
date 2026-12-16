"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Navigation, Plus } from "lucide-react";
import { ShareTripButton } from "@/components/trips/share-trip-button";
import { DialFace } from "@/components/trips/trip-dial";
import { useTrip } from "@/components/trips/trip-data";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { expenseCategory, placeCategory } from "@/lib/constants/categories";
import { cn } from "@/lib/utils";
import type { ItineraryItem } from "@/lib/types/database";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { computeMemberNetBalances } from "@/lib/utils/splitwise-settlements";
import { getDayDateLabel, getItemTimeStatus } from "@/lib/utils/time-status";
import { tripPhase } from "@/lib/utils/trip-countdown";
import { addDaysToKey, formatDateKey, vnDateKey } from "@/lib/utils/vn-time";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

/** Trang đầu của chuyến: trả lời "giờ làm gì, tới đâu, hết bao nhiêu". */
export function TripOverview() {
  const { tripId, trip, members, items, expenses, me, now } = useTrip();
  const phase = tripPhase(trip.start_date, trip.end_date, now);

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-6">
      <header className="flex flex-col items-center gap-7 py-2 text-center sm:py-4 md:flex-row md:justify-between md:text-left">
        <div className="min-w-0">
          <h1 className="brutal-heading text-balance break-words text-4xl leading-[1.05] sm:text-6xl">
            {trip.name}
          </h1>
          <p className="mt-3 text-lg tabular-nums">
            {formatDateKey(trip.start_date)} đến {formatDateKey(trip.end_date)}, {phase.length} ngày
          </p>
          {trip.description ? (
            <p className="mt-1 max-w-[60ch] text-[#123640]/80">{trip.description}</p>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 md:justify-start">
            <Link
              href={`/trips/${tripId}/members`}
              className="glass-lens flex min-h-12 items-center gap-2.5 rounded-full py-1 pl-2 pr-4 text-sm font-semibold"
            >
              <span className="flex">
                {members.slice(0, 5).map((m, i) => (
                  <Avatar key={m.id} className={cn("ring-2 ring-white", i > 0 && "-ml-1.5")}>
                    {m.profiles.avatar_url ? <AvatarImage src={m.profiles.avatar_url} /> : null}
                    <AvatarFallback className="bg-[#FFE3CB] text-xs font-semibold text-[#123640]">
                      {m.profiles.display_name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                ))}
              </span>
              {members.length === 1 ? "Rủ thêm bạn" : `${members.length} người`}
            </Link>
            <ShareTripButton
              tripId={tripId}
              className="glass-lens inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold disabled:opacity-60"
            />
          </div>
        </div>
        {phase.phase !== "past" ? (
          <div className="glass-lens relative grid aspect-square w-56 shrink-0 place-items-center rounded-full sm:w-64">
            <DialFace phase={phase} />
          </div>
        ) : null}
      </header>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-5">
        <NextUp className="lg:col-span-3" items={items} startDate={trip.start_date} now={now} />
        <Spending
          className="lg:col-span-2"
          balance={
            trip.expense_mode === "common_fund"
              ? 0
              : (computeMemberNetBalances(expenses, members).find((b) => b.userId === me.id)
                  ?.balance ?? 0)
          }
        />
      </div>

      <DayStrip />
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
        <section className={cn("brutal-card flex flex-col justify-center gap-4 p-6 sm:p-8", className)}>
          <div>
            <h2 className="brutal-heading text-2xl">
              {freeDays === 1 ? "Ngày cuối còn trống" : `${freeDays} ngày tới còn trống`}
            </h2>
            <p className="mt-1 text-[#123640]/80">
              Đã đi hết {items.length} nơi trong lịch. {getDayDateLabel(freeFrom, startDate)} chưa có kế hoạch.
            </p>
          </div>
          <Link
            href={`/trips/${tripId}/itinerary#ngay-${freeFrom}`}
            className="brutal-btn-lime min-h-12 w-fit gap-2 px-5 text-sm"
          >
            {canEdit ? "Lên kế hoạch tiếp" : "Xem lịch trình"}
          </Link>
        </section>
      );
    }
    return (
      <section className={cn("brutal-card flex flex-col justify-center gap-4 p-6 sm:p-8", className)}>
        <div>
          <h2 className="brutal-heading text-2xl">
            {empty ? "Chưa có lịch trình" : "Đã đi hết lịch trình"}
          </h2>
          <p className="mt-1 text-[#123640]/80">
            {empty
              ? "Thêm nơi muốn đến, cả nhóm sẽ thấy ngay trên lịch và bản đồ."
              : `Cả nhóm đã ghé ${items.length} nơi trong chuyến này.`}
          </p>
        </div>
        <Link
          href={`/trips/${tripId}/itinerary`}
          className="brutal-btn-lime min-h-12 w-fit gap-2 px-5 text-sm"
        >
          {empty && canEdit ? (
            <>
              <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              Lên lịch trình
            </>
          ) : (
            "Xem lịch trình"
          )}
        </Link>
      </section>
    );
  }

  const [{ item, active }, ...rest] = queue;
  const category = placeCategory(item.category);
  const Icon = category.icon;
  const href = googleMapsNavigationHref(item.google_maps_url, item.latitude, item.longitude);

  return (
    <section className={cn("brutal-card flex flex-col p-5 sm:p-7", className)}>
      <h2 className="text-sm font-semibold">{active ? "Đang diễn ra" : "Tiếp theo"}</h2>
      <div className="mt-3 flex items-start gap-4">
        <span className={cn("grid size-14 shrink-0 place-items-center rounded-full", category.bg)}>
          <Icon className="size-6" strokeWidth={1.8} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="brutal-heading break-words text-2xl leading-tight sm:text-3xl">{item.title}</p>
          <p className="mt-1 text-[#123640]/80">
            {item.start_time ? (
              <strong className="font-semibold tabular-nums text-[#123640]">
                {item.start_time.slice(0, 5)}
                {item.end_time ? ` đến ${item.end_time.slice(0, 5)}` : ""},{" "}
              </strong>
            ) : null}
            {getDayDateLabel(item.day_number, startDate)}
          </p>
          {item.location_name ? (
            <p className="mt-0.5 line-clamp-2 text-sm text-[#123640]/80">{item.location_name}</p>
          ) : null}
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="brutal-btn-lime mt-4 min-h-11 gap-2 px-5 text-sm"
            >
              <Navigation className="size-4" strokeWidth={2} aria-hidden />
              Chỉ đường
            </a>
          ) : null}
        </div>
      </div>

      {rest.length > 0 ? (
        <ul className="mt-5 divide-y divide-[#123640]/10 border-t border-[#123640]/10">
          {rest.slice(0, 2).map(({ item: next }) => (
            <li key={next.id} className="flex items-baseline gap-4 py-2.5 text-sm">
              <span className="w-14 shrink-0 font-semibold tabular-nums">
                {next.start_time ? next.start_time.slice(0, 5) : `Ngày ${next.day_number}`}
              </span>
              <span className="min-w-0 flex-1 truncate">{next.title}</span>
              {next.start_time ? (
                <span className="shrink-0 text-[#123640]/75">Ngày {next.day_number}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function Spending({ balance, className }: { balance: number; className?: string }) {
  const { tripId, expenses } = useTrip();
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const byCategory = useMemo(() => {
    const sums = new Map<string, number>();
    for (const e of expenses) sums.set(e.category, (sums.get(e.category) ?? 0) + e.amount);
    return [...sums.entries()].sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  return (
    <Link
      href={`/trips/${tripId}/expenses`}
      className={cn("sun-card group flex flex-col p-5 sm:p-7", className)}
    >
      <span className="flex items-center justify-between text-sm font-semibold">
        Chi phí
        <ArrowRight
          className="size-5 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
          strokeWidth={2}
          aria-hidden
        />
      </span>
      <span className="brutal-heading mt-2 text-3xl tabular-nums !text-white sm:text-4xl">
        {formatVND(total)}
      </span>
      {Math.abs(balance) > 0.5 ? (
        <span className="mt-2 w-fit rounded-full bg-white px-3 py-1 text-sm font-semibold text-[#123640]">
          {balance > 0 ? "Bạn được nhận lại " : "Bạn cần trả "}
          <span className="tabular-nums">{formatVND(Math.abs(balance))}</span>
        </span>
      ) : null}
      {byCategory.length > 0 ? (
        <span className="mt-auto block pt-5">
          <span className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {byCategory.map(([cat, sum]) => (
              <span
                key={cat}
                style={{ flexGrow: sum, background: expenseCategory(cat).color }}
                className="basis-0"
              />
            ))}
          </span>
          <span className="mt-3 block space-y-1 text-sm">
            {byCategory.slice(0, 4).map(([cat, sum]) => (
              <span key={cat} className="flex items-center gap-2">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: expenseCategory(cat).color }}
                  aria-hidden
                />
                <span className="flex-1">{expenseCategory(cat).label}</span>
                <span className="tabular-nums">{formatVND(sum)}</span>
              </span>
            ))}
          </span>
        </span>
      ) : (
        <span className="mt-2 text-sm">Chưa có khoản chi nào. Bấm để thêm.</span>
      )}
    </Link>
  );
}

/** Cả chuyến như một dải cuống vé, mỗi ngày một cuống. */
function DayStrip() {
  const { tripId, trip, items, now } = useTrip();
  const phase = tripPhase(trip.start_date, trip.end_date, now);
  const today = vnDateKey(now);
  const lastDay = Math.max(phase.length, 1, ...items.map((i) => i.day_number));

  return (
    <section>
      <h2 className="brutal-heading mb-3 text-xl">Từng ngày</h2>
      <div className="brutal-card overflow-x-auto [scrollbar-width:thin]">
        <ol className="flex min-w-full">
          {Array.from({ length: lastDay }, (_, i) => i + 1).map((day) => {
            const key = addDaysToKey(trip.start_date, day - 1);
            const list = items
              .filter((i) => i.day_number === day)
              .sort((a, b) => a.sort_order - b.sort_order);
            const isToday = key === today;
            const [weekday] = getDayDateLabel(day, trip.start_date).split(",");
            return (
              <li
                key={day}
                className="min-w-40 flex-1 border-[#123640]/25 [&:not(:first-child)]:border-l-[1.5px] [&:not(:first-child)]:border-dashed"
              >
                <Link
                  href={`/trips/${tripId}/itinerary#ngay-${day}`}
                  className={cn(
                    "flex h-full flex-col p-4 transition-colors hover:bg-white/35",
                    isToday && "bg-white/55"
                  )}
                >
                  <span className="flex items-baseline gap-2">
                    <span
                      className={cn(
                        "brutal-heading text-3xl tabular-nums",
                        isToday && "!text-[#B93C0A]"
                      )}
                    >
                      {key.slice(8)}
                    </span>
                    <span className="text-sm font-medium">{isToday ? "Hôm nay" : weekday}</span>
                  </span>
                  <span className="mt-3 block space-y-1 text-sm">
                    {list.slice(0, 3).map((i) => (
                      <span key={i.id} className="block truncate">
                        {i.title}
                      </span>
                    ))}
                    {list.length > 3 ? (
                      <span className="block text-[#123640]/75">và {list.length - 3} nơi nữa</span>
                    ) : null}
                    {list.length === 0 ? (
                      <span className="block text-[#123640]/70">Còn trống</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
