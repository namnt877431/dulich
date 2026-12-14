"use client";

import { cn } from "@/lib/utils";
import { getStatusColor, type TimeStatus } from "@/lib/utils/time-status";

const STATUS_ITEMS: { status: TimeStatus; label: string }[] = [
  { status: "upcoming", label: "Chưa đi" },
  { status: "active", label: "Đang diễn ra" },
  { status: "past", label: "Đã đi" },
];

interface StatusCount {
  status: TimeStatus;
  count: number;
}

interface MapStatusFilterProps {
  statuses: StatusCount[];
  activeStatuses: Set<TimeStatus>;
  onToggle: (status: TimeStatus) => void;
}

export function MapStatusFilter({
  statuses,
  activeStatuses,
  onToggle,
}: MapStatusFilterProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[10px] font-bold text-gray-500">
        Trạng thái
      </span>
      <div className="flex flex-wrap gap-2">
        {statuses.map(({ status, count }) => {
          const active = activeStatuses.has(status);
          const color = getStatusColor(status);
          const label = STATUS_ITEMS.find((s) => s.status === status)?.label ?? status;

          return (
            <button
              key={status}
              type="button"
              onClick={() => onToggle(status)}
              className={cn(
                "brutal-badge cursor-pointer select-none transition-all duration-100 text-[#0F2A33] text-xs border border-white/70",
                active ? "brutal-shadow-sm" : "opacity-40 translate-x-[2px] translate-y-[2px] shadow-none"
              )}
              style={{
                backgroundColor: active ? color : "#e5e7eb",
              }}
            >
              <span
                className="mr-1 inline-block h-2.5 w-2.5 border border-white/70 rounded-lg"
                style={{ backgroundColor: color }}
              />
              {label}
              <span className="ml-1 font-mono text-[10px]">({count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
