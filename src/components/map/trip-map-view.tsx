"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Car, Navigation, SlidersHorizontal } from "lucide-react";
import { TripMap } from "@/components/map/trip-map";
import { useTrip } from "@/components/trips/trip-data";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { placeCategory } from "@/lib/constants/categories";
import { describeLegs, useRouteLegs } from "@/lib/hooks/use-route-legs";
import { cn } from "@/lib/utils";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { getItemTimeStatus } from "@/lib/utils/time-status";

type DayFilter = number | "all";

export function TripMapView() {
  const { tripId, trip, items, now } = useTrip();
  const [hiddenCategories, setHiddenCategories] = useState<string[]>([]);
  const [hidePast, setHidePast] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const daysRef = useRef<HTMLDivElement>(null);

  const located = useMemo(
    () =>
      items
        .filter((i) => i.latitude != null && i.longitude != null)
        .sort((a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order),
    [items]
  );
  const days = [...new Set(located.map((i) => i.day_number))];
  const categories = [...new Set(located.map((i) => i.category))];

  // Đang đi thì mở sẵn ngày hôm nay, còn lại xem cả chuyến
  const [chosenDay, setChosenDay] = useState<DayFilter>(() => {
    const today = located.find(
      (i) => getItemTimeStatus(i.day_number, null, null, trip.start_date, now) === "active"
    );
    return today?.day_number ?? "all";
  });
  const day = chosenDay !== "all" && days.includes(chosenDay) ? chosenDay : "all";

  const stops = useMemo(
    () =>
      located
        .map((item) => ({
          item,
          status: getItemTimeStatus(
            item.day_number,
            item.start_time,
            item.end_time,
            trip.start_date,
            now
          ),
        }))
        .filter(
          ({ item, status }) =>
            (day === "all" || item.day_number === day) &&
            !hiddenCategories.includes(item.category) &&
            !(hidePast && status === "past")
        ),
    [located, trip.start_date, now, day, hiddenCategories, hidePast]
  );
  // `now` nhích mỗi 30 giây làm `stops` đổi tham chiếu; chặng đường chỉ phụ thuộc danh sách điểm
  const stopKey = stops.map((s) => s.item.id).join();
  const stopItems = useMemo(
    () => stopKey.split(",").flatMap((id) => located.find((i) => i.id === id) ?? []),
    [stopKey, located]
  );
  const legs = useRouteLegs(stopItems);
  const missing = items.length - located.length;
  const filterCount = hiddenCategories.length + (hidePast ? 1 : 0);

  const select = useCallback((id: string | null) => setSelectedId(id), []);

  useEffect(() => {
    if (!selectedId) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-stop="${selectedId}"]`);
    if (!list || !row) return;
    list.scrollTo({
      left: row.offsetLeft - (list.clientWidth - row.clientWidth) / 2,
      top: row.offsetTop - (list.clientHeight - row.clientHeight) / 2,
      behavior: "smooth",
    });
  }, [selectedId]);

  useEffect(() => {
    const row = daysRef.current;
    const on = row?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (row && on) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.clientWidth) / 2, behavior: "smooth" });
  }, [day]);

  if (located.length === 0) {
    return (
      <div className="brutal-card mx-auto flex max-w-5xl flex-col items-center gap-4 px-6 py-16 text-center">
        <h1 className="brutal-heading text-2xl">Bản đồ đang trống</h1>
        <p className="max-w-[46ch] text-[#123640]/80">
          {items.length === 0
            ? "Thêm nơi muốn đến vào lịch trình, các điểm và đường đi sẽ hiện ở đây."
            : "Các mục trong lịch trình chưa có vị trí. Mở từng mục và chọn địa điểm để hiện lên bản đồ."}
        </p>
        <Link href={`/trips/${tripId}/itinerary`} className="brutal-btn-lime min-h-12 px-5 text-sm">
          Mở lịch trình
        </Link>
      </div>
    );
  }

  const chip = (on: boolean) =>
    cn(
      "min-h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors",
      on ? "bg-[#D64C15] text-white" : "hover:bg-white/50"
    );

  return (
    <div className="relative h-[calc(100dvh-12.75rem)] min-h-[30rem] md:h-[calc(100dvh-12.5rem)]">
      <h1 className="sr-only">Bản đồ</h1>

      <div className="brutal-card absolute inset-0 overflow-hidden md:left-[21.5rem]">
        <TripMap stops={stops} legs={legs} selectedId={selectedId} onSelect={select} />
      </div>

      {/* Chọn ngày và lọc, nổi trên bản đồ */}
      <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex gap-2 md:left-[22.25rem] md:right-3 md:top-3">
        <div
          ref={daysRef}
          role="group"
          aria-label="Chọn ngày"
          className="glass-lens map-glass pointer-events-auto relative flex min-w-0 gap-0.5 overflow-x-auto rounded-full p-1 [scrollbar-width:none]"
        >
          <button type="button" aria-pressed={day === "all"} onClick={() => setChosenDay("all")} className={chip(day === "all")}>
            Cả chuyến
          </button>
          {days.map((d) => (
            <button key={d} type="button" aria-pressed={day === d} onClick={() => setChosenDay(d)} className={chip(day === d)}>
              Ngày {d}
            </button>
          ))}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            className="glass-lens map-glass pointer-events-auto ml-auto flex size-12 shrink-0 items-center justify-center gap-1 rounded-full text-sm font-semibold"
            aria-label={filterCount > 0 ? `Lọc, đang ẩn ${filterCount} nhóm` : "Lọc"}
          >
            <SlidersHorizontal className="size-[1.1rem]" strokeWidth={2} aria-hidden />
            {filterCount > 0 ? filterCount : null}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-48">
            {categories.map((c) => (
              <DropdownMenuCheckboxItem
                key={c}
                className="min-h-10"
                checked={!hiddenCategories.includes(c)}
                onCheckedChange={() =>
                  setHiddenCategories((prev) =>
                    prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                  )
                }
              >
                {placeCategory(c).label}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              className="min-h-10"
              checked={!hidePast}
              onCheckedChange={() => setHidePast((v) => !v)}
            >
              Nơi đã đi
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Danh sách điểm: cột trái trên máy tính, hàng thẻ vuốt ngang trên điện thoại */}
      <section className="absolute inset-x-0 bottom-6 z-10 md:inset-y-0 md:right-auto md:flex md:w-80 md:flex-col md:overflow-hidden md:rounded-[1.75rem] md:[background:var(--glass-sheen)] md:[box-shadow:var(--glass-shadow)] md:backdrop-blur-xl">
        <div className="hidden px-5 pb-3 pt-4 md:block">
          <h2 className="brutal-heading text-xl">
            {day === "all" ? "Cả chuyến" : `Ngày ${day}`}, {stops.length} nơi
          </h2>
          <p className="text-sm tabular-nums text-[#123640]/80">
            {legs.length === 0
              ? "Bấm vào một nơi để xem trên bản đồ"
              : `Đường đi ${describeLegs(legs)}`}
          </p>
        </div>

        {stops.length === 0 ? (
          <p className="mx-3 rounded-full bg-white px-4 py-3 text-center text-sm md:mx-5 md:rounded-2xl">
            Bộ lọc đang ẩn hết các điểm.
          </p>
        ) : (
          <ol
            ref={listRef}
            className="relative flex snap-x snap-mandatory gap-2 overflow-auto px-2 pb-1 [scrollbar-width:none] md:snap-none md:flex-col md:gap-0 md:px-3 md:pb-3 md:[scrollbar-width:thin]"
          >
            {stops.map(({ item, status }, i) => {
              const leg = legs.find((l) => l.toId === item.id);
              const on = item.id === selectedId;
              const href = googleMapsNavigationHref(
                item.google_maps_url,
                item.latitude,
                item.longitude
              );
              return (
                <li
                  key={item.id}
                  data-stop={item.id}
                  className="w-[78%] shrink-0 snap-center md:w-auto"
                >
                  {leg ? (
                    <p className="hidden items-center gap-1.5 py-1 pl-[3.25rem] text-xs tabular-nums text-[#123640]/75 md:flex">
                      <Car className="size-3.5" strokeWidth={2} aria-hidden />
                      {describeLegs([leg])}
                    </p>
                  ) : null}
                  <div
                    className={cn(
                      "flex items-center gap-1 rounded-3xl bg-[#FFF8F2]/95 pr-2 shadow-lg transition-colors md:rounded-2xl md:bg-transparent md:shadow-none",
                      on ? "bg-white md:bg-white" : "md:hover:bg-white/50"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => select(on ? null : item.id)}
                      aria-pressed={on}
                      className="flex min-w-0 flex-1 items-center gap-3 p-2.5 text-left"
                    >
                      <span className="map-pin shrink-0" data-status={status} data-selected={on}>
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{item.title}</span>
                        <span className="block truncate text-xs tabular-nums text-[#123640]/80">
                          {day === "all" ? `Ngày ${item.day_number}` : placeCategory(item.category).label}
                          {item.start_time ? `, ${item.start_time.slice(0, 5)}` : ""}
                          {status === "past" ? ", đã đi" : status === "active" ? ", đang diễn ra" : ""}
                        </span>
                      </span>
                    </button>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Chỉ đường tới ${item.title}`}
                        title="Chỉ đường"
                        className={cn(
                          "grid size-10 shrink-0 place-items-center rounded-full transition-colors",
                          on ? "bg-[#D64C15] text-white" : "hover:bg-white"
                        )}
                      >
                        <Navigation className="size-4" strokeWidth={2} aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {missing > 0 ? (
          <p className="mt-auto hidden border-t border-[#123640]/10 px-5 py-3 text-xs text-[#123640]/80 md:block">
            {missing} mục trong lịch trình chưa có vị trí.{" "}
            <Link href={`/trips/${tripId}/itinerary`} className="font-semibold underline">
              Bổ sung
            </Link>
          </p>
        ) : null}
      </section>
    </div>
  );
}
