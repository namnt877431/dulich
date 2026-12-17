"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { CalendarPlus } from "lucide-react";
import {
  deleteItineraryItemAction,
  moveItineraryItemToDayAction,
  reorderItineraryDayAction,
} from "@/app/actions/itinerary";
import { extendTripAction } from "@/app/actions/trips";
import { AddItemDialog } from "@/components/itinerary/add-item-dialog";
import { DAY_DROP_PREFIX, ItineraryDay } from "@/components/itinerary/itinerary-day";
import { PocketGuideExport } from "@/components/itinerary/pocket-guide-export";
import { useTrip } from "@/components/trips/trip-data";
import { describeLegs } from "@/lib/hooks/use-route-legs";
import type { ItineraryItem } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { getDayDateLabel, getItemTimeStatus } from "@/lib/utils/time-status";
import { tripPhase } from "@/lib/utils/trip-countdown";
import { addDaysToKey, formatDateKey, vnDateKey } from "@/lib/utils/vn-time";

export function ItineraryView() {
  const { tripId, trip, items, setItems, setTrip, refresh, canEdit, legs, now } = useTrip();
  const [extending, setExtending] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDay, setDialogDay] = useState(1);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);

  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order),
    [items]
  );

  const tripLength = tripPhase(trip.start_date, trip.end_date, now).length;
  // Chuyến bị rút ngắn vẫn hiện các ngày dư còn mục, để dời chúng vào trong chuyến
  const dayCount = Math.max(tripLength, 1, ...items.map((i) => i.day_number));
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);
  const itemsOf = (day: number) => sorted.filter((i) => i.day_number === day);

  const done = items.filter(
    (i) =>
      getItemTimeStatus(i.day_number, i.start_time, i.end_time, trip.start_date, now) === "past"
  ).length;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor)
  );

  async function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const moved = items.find((i) => i.id === active.id);
    if (!moved) return;

    const overId = String(over.id);
    const target = items.find((i) => i.id === overId);
    const day = overId.startsWith(DAY_DROP_PREFIX)
      ? Number(overId.slice(DAY_DROP_PREFIX.length))
      : target?.day_number;
    if (!day) return;

    if (day !== moved.day_number) {
      setItems((prev) => prev.map((i) => (i.id === moved.id ? { ...i, day_number: day } : i)));
      const { error } = await moveItineraryItemToDayAction(moved.id, day);
      if (error) void refresh("itinerary");
      return;
    }

    const list = itemsOf(day);
    const order = arrayMove(
      list,
      list.findIndex((i) => i.id === moved.id),
      list.findIndex((i) => i.id === overId)
    ).map((i) => i.id);
    setItems((prev) =>
      prev.map((i) => (order.includes(i.id) ? { ...i, sort_order: order.indexOf(i.id) } : i))
    );
    const { error } = await reorderItineraryDayAction(tripId, order);
    if (error) void refresh("itinerary");
  }

  async function handleExtend() {
    setExtending(true);
    const { data, error } = await extendTripAction(tripId, dayCount);
    setExtending(false);
    if (error) window.alert(error.message);
    else setTrip(data);
  }

  function openAdd(day: number) {
    setEditItem(null);
    setDialogDay(day);
    setDialogOpen(true);
  }

  function openEdit(item: ItineraryItem) {
    setEditItem(item);
    setDialogDay(item.day_number);
    setDialogOpen(true);
  }

  async function handleDelete(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    const { error } = await deleteItineraryItemAction(id);
    if (error) {
      window.alert(error.message);
      void refresh("itinerary");
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-3 flex items-center justify-between gap-x-4 sm:mb-6">
        <div>
          <h1 className="brutal-heading text-2xl sm:text-4xl">Lịch trình</h1>
          {items.length > 0 ? (
            <p className="mt-0.5 text-sm tabular-nums text-[#123640]/85 sm:text-base">
              Đã đi {done}/{items.length} nơi
              {legs.length > 0 ? `, đường đi ${describeLegs(legs)}` : ""}
            </p>
          ) : null}
        </div>
        <PocketGuideExport
          tripName={trip.name}
          startDate={trip.start_date}
          endDate={trip.end_date}
          items={items}
        />
      </header>

      <div className="md:grid md:grid-cols-[5rem_minmax(0,1fr)] md:gap-6">
        <DayRail days={days} startDate={trip.start_date} now={now} counts={items} />

        <div className="min-w-0">
          <DndContext
            id="itinerary"
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div className="space-y-3 sm:space-y-5">
              {days.map((day) => (
                <ItineraryDay
                  key={day}
                  day={day}
                  items={itemsOf(day)}
                  legs={legs}
                  startDate={trip.start_date}
                  now={now}
                  outside={day > tripLength}
                  canEdit={canEdit}
                  onAdd={openAdd}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </DndContext>

          {canEdit ? (
            <button
              type="button"
              onClick={() => void handleExtend()}
              disabled={extending}
              className="glass-lens mx-auto mt-6 flex min-h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold disabled:opacity-60"
            >
              <CalendarPlus className="size-[1.1rem]" strokeWidth={2} aria-hidden />
              Thêm ngày {formatDateKey(addDaysToKey(trip.start_date, dayCount)).slice(0, 5)}
            </button>
          ) : null}
        </div>
      </div>

      <AddItemDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        tripId={tripId}
        dayNumber={dialogDay}
        sortOrder={itemsOf(dialogDay).length}
        editItem={editItem}
        onSaved={() => void refresh("itinerary")}
      />
    </div>
  );
}

/** Cột ngày tròn bên trái (điện thoại: hàng ngang), luôn bám theo khi cuộn. */
function DayRail({
  days,
  startDate,
  now,
  counts,
}: {
  days: number[];
  startDate: string;
  now: number;
  counts: ItineraryItem[];
}) {
  const [scrolled, setScrolled] = useState(days[0]);
  const dayCount = days.length;
  const today = vnDateKey(now);
  const todayNumber = days.find((day) => addDaysToKey(startDate, day - 1) === today);

  // Đang đi thì mở thẳng hôm nay, khỏi cuộn qua các ngày đã xong
  const openAt = useRef(todayNumber);
  useEffect(() => {
    const day = openAt.current;
    if (!day || day === 1 || window.location.hash) return;
    document.getElementById(`ngay-${day}`)?.scrollIntoView();
  }, []);

  // Ngày vừa chọn giữ sáng tới khi người dùng tự cuộn: ngày ở cuối trang không cuộn lên đỉnh được
  const [picked, setPicked] = useState<number | null>(todayNumber ?? null);
  useEffect(() => {
    const release = () => setPicked(null);
    const events = ["wheel", "touchmove", "keydown"] as const;
    events.forEach((name) => window.addEventListener(name, release, { passive: true }));
    return () => events.forEach((name) => window.removeEventListener(name, release));
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setScrolled(Number((hit.target as HTMLElement).dataset.day));
      },
      { rootMargin: "-25% 0px -65% 0px" }
    );
    document.querySelectorAll("[data-day]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [dayCount]);

  const current = picked ?? scrolled;

  useEffect(() => {
    const rail = document.getElementById("day-rail");
    const chip = document.getElementById(`day-chip-${current}`);
    if (!rail || !chip) return;
    rail.scrollTo({
      left: chip.offsetLeft - (rail.clientWidth - chip.clientWidth) / 2,
      top: chip.offsetTop - (rail.clientHeight - chip.clientHeight) / 2,
      behavior: "smooth",
    });
  }, [current]);

  return (
    <nav
      id="day-rail"
      aria-label="Chọn ngày"
      className="glass-lens sticky top-[5rem] z-20 mb-3 flex gap-1 overflow-auto rounded-full p-1.5 [scrollbar-width:none] md:mb-0 md:max-h-[calc(100dvh-7rem)] md:flex-col md:self-start"
    >
      {days.map((day) => {
        const key = addDaysToKey(startDate, day - 1);
        const [weekday] = getDayDateLabel(day, startDate).split(",");
        const on = day === current;
        const filled = counts.some((i) => i.day_number === day);
        return (
          <a
            key={day}
            id={`day-chip-${day}`}
            href={`#ngay-${day}`}
            onClick={(e) => {
              e.preventDefault();
              setPicked(day);
              document.getElementById(`ngay-${day}`)?.scrollIntoView({ behavior: "smooth" });
            }}
            aria-current={on ? "true" : undefined}
            aria-label={`Ngày ${day}, ${getDayDateLabel(day, startDate)}${key === today ? ", hôm nay" : ""}`}
            className={cn(
              "relative grid size-12 shrink-0 place-content-center rounded-full text-center transition-colors md:size-[4.25rem]",
              on ? "bg-[#D64C15] text-white" : "hover:bg-white/50",
              key === today && !on && "bg-white/70 text-[#B93C0A]"
            )}
          >
            <span className="text-[11px] font-medium leading-none">
              {weekday === "Chủ nhật" ? "CN" : weekday.replace("Thứ ", "T")}
            </span>
            <span className="brutal-heading mt-0.5 text-xl leading-none tabular-nums !text-current">
              {key.slice(8)}
            </span>
            <span
              className={cn(
                "mx-auto mt-1 size-1 rounded-full",
                filled ? "bg-current" : "bg-transparent"
              )}
              aria-hidden
            />
          </a>
        );
      })}
    </nav>
  );
}
