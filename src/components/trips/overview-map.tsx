"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, MapPinned } from "lucide-react";
import { TripMap } from "@/components/map/trip-map";
import { useTrip } from "@/components/trips/trip-data";
import { describeLegs } from "@/lib/hooks/use-route-legs";
import { cn } from "@/lib/utils";
import { getItemTimeStatus } from "@/lib/utils/time-status";

const ignore = () => {};

/** Bản đồ thu nhỏ để nhìn nhanh; bấm vào là mở tab Bản đồ. */
export function OverviewMap({ className }: { className?: string }) {
  const { tripId, trip, items, legs, now } = useTrip();

  const { stops, today } = useMemo(() => {
    const located = items
      .filter((i) => i.latitude != null && i.longitude != null)
      .sort((a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order);
    // Như tab Bản đồ: đang đi thì chỉ hiện ngày hôm nay, nếu hôm nay có điểm
    const ofToday = located.filter(
      (i) => getItemTimeStatus(i.day_number, null, null, trip.start_date, now) === "active"
    );
    return {
      today: ofToday.length > 0,
      stops: (ofToday.length > 0 ? ofToday : located).map((item) => ({
        item,
        status: getItemTimeStatus(item.day_number, item.start_time, item.end_time, trip.start_date, now),
      })),
    };
  }, [items, trip.start_date, now]);

  const ids = new Set(stops.map((s) => s.item.id));
  const shownLegs = legs.filter((l) => ids.has(l.fromId) && ids.has(l.toId));
  const arrow = (
    <ArrowRight
      className="size-5 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
      strokeWidth={2}
      aria-hidden
    />
  );

  if (stops.length === 0) {
    return (
      <Link
        href={`/trips/${tripId}/map`}
        className={cn("brutal-card group flex min-h-12 items-center gap-2.5 px-4 text-sm sm:px-5", className)}
      >
        <MapPinned className="size-5 shrink-0" strokeWidth={1.8} aria-hidden />
        <span className="min-w-0 flex-1">
          <strong className="font-semibold">Bản đồ</strong>, chưa có nơi nào được ghim
        </span>
        {arrow}
      </Link>
    );
  }

  return (
    <section className={cn("brutal-card group relative h-36 overflow-hidden sm:h-56", className)}>
      {/* Chỉ để xem: không nhận chạm nên vuốt trang không bị bản đồ giữ lại */}
      <div className="absolute inset-0" inert>
        <TripMap stops={stops} legs={shownLegs} selectedId={null} onSelect={ignore} preview />
      </div>
      <Link
        href={`/trips/${tripId}/map`}
        className="absolute inset-0 z-10 flex items-start rounded-[inherit] p-2"
      >
        <span className="glass-lens map-glass flex min-h-9 max-w-full items-center gap-2 rounded-full px-3.5 text-sm">
          <span className="truncate">
            <strong className="font-semibold">{today ? "Bản đồ hôm nay" : "Bản đồ"}</strong>, {stops.length} nơi
            {shownLegs.length > 0 ? `, ${describeLegs(shownLegs)}` : ""}
          </span>
          {arrow}
        </span>
      </Link>
    </section>
  );
}
