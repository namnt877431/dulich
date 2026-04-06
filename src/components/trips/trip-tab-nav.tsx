"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { CalendarDays, Map, Receipt, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Tổng quan", segment: null, icon: CalendarDays },
  { label: "Lịch trình", segment: "itinerary", icon: CalendarDays },
  { label: "Bản đồ", segment: "map", icon: Map },
  { label: "Chi phí", segment: "expenses", icon: Receipt },
  { label: "Thành viên", segment: "members", icon: UsersRound },
] as const;

function TabLink({
  tripId,
  tab,
  active,
  className,
  onNavigateStart,
}: {
  tripId: string;
  tab: (typeof TABS)[number];
  active: string | null;
  className?: string;
  onNavigateStart?: () => void;
}) {
  const isActive = active === tab.segment;
  const href =
    tab.segment === null
      ? `/trips/${tripId}`
      : `/trips/${tripId}/${tab.segment}`;
  const Icon = tab.icon;

  return (
    <Link
      href={href}
      onClick={() => {
        if (!isActive) onNavigateStart?.();
      }}
      className={cn(
        "flex w-full min-h-[3rem] items-center justify-center gap-2 border-[3px] border-black px-2 py-2 text-center text-[11px] font-black uppercase tracking-wide transition-all duration-100 sm:min-h-0 sm:px-3 sm:text-sm md:min-h-[2.75rem] md:flex-1 md:min-w-0",
        isActive
          ? "bg-[#A3E635] brutal-shadow-sm"
          : "bg-white hover:bg-gray-100 active:brutal-pressed",
        className
      )}
    >
      <Icon className="h-4 w-4 shrink-0" strokeWidth={2.5} />
      <span className="leading-tight md:truncate">{tab.label}</span>
    </Link>
  );
}

export function TripTabNav({ tripId }: { tripId: string }) {
  const active = useSelectedLayoutSegment();
  const [navigating, setNavigating] = useState(false);
  const prevSegmentRef = useRef<string | null>(active);
  const row1 = TABS.slice(0, 3);
  const row2 = TABS.slice(3, 5);

  useEffect(() => {
    if (!navigating) {
      prevSegmentRef.current = active;
      return;
    }

    if (prevSegmentRef.current === active) {
      return;
    }

    prevSegmentRef.current = active;
    const timeout = setTimeout(() => {
      setNavigating(false);
    }, 600);

    return () => clearTimeout(timeout);
  }, [active, navigating]);

  return (
    <nav
      className="relative mx-auto w-full max-w-7xl md:max-w-none"
      aria-label="Điều hướng chuyến đi"
    >
      {navigating ? (
        <div
          className="animate-brutal-page-overlay fixed inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="animate-brutal-page-panel brutal-card flex max-w-xs flex-col items-center gap-4 border-[3px] border-black bg-[#FEF9C3] p-6 text-center brutal-shadow-lg">
            <div className="border-[3px] border-black bg-[#A3E635] p-4 brutal-shadow-lg animate-bounce">
              <CalendarDays className="h-9 w-9 text-black" strokeWidth={2.5} />
            </div>
            <p className="text-base font-black uppercase text-black">
              Đang chuyển trang…
            </p>
            <p className="max-w-[260px] text-sm font-bold text-gray-800">
              Đang tải nội dung chuyến đi, vui lòng đợi một chút.
            </p>
          </div>
        </div>
      ) : null}
      {/* Mobile: 3 + 2, căn giữa */}
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-2 md:hidden">
        <div className="grid w-full grid-cols-3 gap-2">
          {row1.map((tab) => (
            <TabLink
              key={tab.label}
              tripId={tripId}
              tab={tab}
              active={active}
              onNavigateStart={() => setNavigating(true)}
            />
          ))}
        </div>
        <div className="mx-auto grid w-full max-w-md grid-cols-2 gap-2">
          {row2.map((tab) => (
            <TabLink
              key={tab.label}
              tripId={tripId}
              tab={tab}
              active={active}
              onNavigateStart={() => setNavigating(true)}
            />
          ))}
        </div>
      </div>

      {/* PC: một hàng 5 nút */}
      <div className="hidden gap-2 md:flex md:w-full md:max-w-5xl md:mx-auto lg:max-w-6xl">
        {TABS.map((tab) => (
          <TabLink
            key={tab.label}
            tripId={tripId}
            tab={tab}
            active={active}
            onNavigateStart={() => setNavigating(true)}
          />
        ))}
      </div>
    </nav>
  );
}
