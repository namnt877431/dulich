"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { CalendarDays, Compass, Luggage, Map, Receipt, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Tổng quan", segment: null, icon: Compass },
  { label: "Lịch trình", segment: "itinerary", icon: CalendarDays },
  { label: "Bản đồ", segment: "map", icon: Map },
  { label: "Chuẩn bị", segment: "prep", icon: Luggage },
  { label: "Chi phí", segment: "expenses", icon: Receipt },
  { label: "Thành viên", short: "Nhóm", segment: "members", icon: UsersRound },
] as const;

/**
 * Viên nang kính với thấu kính trượt tới tab được chọn.
 * Điện thoại: neo ở đáy màn hình. Từ md: nằm đầu trang chuyến đi.
 */
export function TripTabNav({ tripId }: { tripId: string }) {
  const active = useSelectedLayoutSegment();
  // Trượt ngay khi bấm, không đợi trang mới tải xong. `from` để bỏ qua lựa chọn cũ khi đã chuyển trang.
  const [pending, setPending] = useState<{ from: string | null; to: number } | null>(null);
  const activeIndex = Math.max(0, TABS.findIndex((t) => t.segment === active));
  const current = pending && pending.from === active ? pending.to : activeIndex;

  // Tải sẵn thư viện bản đồ lúc rảnh để lần đầu mở tab Bản đồ không phải chờ
  useEffect(() => {
    const t = setTimeout(() => void import("@/components/map/trip-map-inner"), 1200);
    return () => clearTimeout(t);
  }, []);

  return (
    <nav
      aria-label="Điều hướng chuyến đi"
      className="glass-lens fixed inset-x-2 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 rounded-full p-1 min-[400px]:inset-x-3 min-[400px]:p-1.5 md:static md:mx-auto md:max-w-4xl"
    >
      <div className="relative grid grid-cols-6">
        <span
          aria-hidden="true"
          className="dock-lens absolute inset-y-0 left-0 w-1/6 rounded-full"
          style={{ transform: `translateX(${current * 100}%)` }}
        />
        {TABS.map((tab, i) => {
          const Icon = tab.icon;
          const on = i === current;
          return (
            <Link
              key={tab.label}
              href={tab.segment === null ? `/trips/${tripId}` : `/trips/${tripId}/${tab.segment}`}
              prefetch
              aria-current={i === activeIndex ? "page" : undefined}
              onClick={() => setPending({ from: active, to: i })}
              className={cn(
                "relative flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold tracking-[-0.03em] min-[400px]:text-[11px] min-[400px]:tracking-normal transition-colors duration-200 md:min-h-[2.75rem] md:flex-row md:gap-2 md:text-sm",
                on ? "text-white" : "text-[#123640] hover:text-[#B23C0C]"
              )}
            >
              <Icon className="h-[1.15rem] w-[1.15rem] shrink-0" strokeWidth={2} />
              {"short" in tab ? (
                <>
                  <span className="whitespace-nowrap leading-none md:hidden">{tab.short}</span>
                  <span className="hidden whitespace-nowrap leading-none md:inline">{tab.label}</span>
                </>
              ) : (
                <span className="whitespace-nowrap leading-none">{tab.label}</span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
