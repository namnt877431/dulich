"use client";

import dynamic from "next/dynamic";
import type { ItineraryItem } from "@/lib/types/database";
import type { TimeStatus } from "@/lib/utils/time-status";

export interface TripMapProps {
  items: ItineraryItem[];
  activeCategories: Set<string>;
  activeDayNumbers: Set<number>;
  activeStatuses: Set<TimeStatus>;
  tripStartDate: string;
}

const TripMapDynamic = dynamic(
  () => import("./trip-map-inner").then((mod) => mod.TripMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[600px] items-center justify-center border border-white/70 bg-white/70 brutal-shadow rounded-lg">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin border border-white/70 border-t-lime-400 rounded-lg" />
          <span className="font-bold text-sm">
            Đang tải bản đồ...
          </span>
        </div>
      </div>
    ),
  }
);

export function TripMap(props: TripMapProps) {
  return <TripMapDynamic {...props} />;
}
