"use client";

import { cn } from "@/lib/utils";
import { getCategoryColor } from "@/lib/utils/time-status";

interface CategoryCount {
  category: string;
  count: number;
}

interface MapLegendProps {
  categories: CategoryCount[];
  activeCategories: Set<string>;
  onToggle: (category: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  transport: "Di chuyển",
  accommodation: "Chỗ ở",
  activity: "Hoạt động",
  food: "Ẩm thực",
  other: "Khác",
};

export function MapLegend({
  categories,
  activeCategories,
  onToggle,
}: MapLegendProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map(({ category, count }) => {
        const active = activeCategories.has(category);
        const color = getCategoryColor(category);
        const label = CATEGORY_LABELS[category] ?? category;

        return (
          <button
            key={category}
            onClick={() => onToggle(category)}
            className={cn(
              "brutal-badge cursor-pointer select-none transition-all duration-100",
              active
                ? "brutal-shadow-sm"
                : "opacity-50 shadow-none"
            )}
            style={{
              backgroundColor: active ? color : "rgba(255,255,255,0.4)",
            }}
          >
            <span
              className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border border-white/70"
              style={{ backgroundColor: color }}
            />
            {label}
            <span className="ml-1 tabular-nums text-[10px] opacity-70">({count})</span>
          </button>
        );
      })}
    </div>
  );
}
