"use client";

import { getStatusColor, type TimeStatus } from "@/lib/utils/time-status";

const STATUS_ITEMS: { status: TimeStatus; label: string }[] = [
  { status: "upcoming", label: "Chưa đi" },
  { status: "active", label: "Đang diễn ra" },
  { status: "past", label: "Đã đi" },
];

export function MapStatusLegend() {
  return (
    <div className="flex flex-wrap gap-2">
      {STATUS_ITEMS.map(({ status, label }) => {
        const color = getStatusColor(status);
        return (
          <div
            key={status}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide"
          >
            <span
              className="inline-block h-3 w-3 border-2 border-black"
              style={{ backgroundColor: color }}
            />
            {label}
          </div>
        );
      })}
    </div>
  );
}
