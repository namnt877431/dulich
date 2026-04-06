"use client";

import { cn } from "@/lib/utils";

interface DayCount {
  day: number;
  count: number;
}

interface MapDayFilterProps {
  days: DayCount[];
  activeDays: Set<number>;
  onToggle: (day: number) => void;
}

export function MapDayFilter({ days, activeDays, onToggle }: MapDayFilterProps) {
  if (days.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[10px] font-black uppercase text-gray-500">
        Ngày
      </span>
      <div className="flex flex-wrap gap-2">
        {days.map(({ day, count }) => {
          const active = activeDays.has(day);
          return (
            <button
              key={day}
              type="button"
              onClick={() => onToggle(day)}
              className={cn(
                "brutal-badge cursor-pointer select-none transition-all duration-100 text-black text-xs",
                active
                  ? "bg-[#FACC15] brutal-shadow-sm"
                  : "opacity-40 translate-x-[2px] translate-y-[2px] shadow-none bg-gray-200"
              )}
            >
              NGÀY {day}
              <span className="ml-1 font-mono text-[10px]">({count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
