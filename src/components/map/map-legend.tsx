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
                : "opacity-40 translate-x-[2px] translate-y-[2px] shadow-none"
            )}
            style={{
              backgroundColor: active ? color : "#e5e7eb",
              borderColor: "#000",
            }}
          >
            <span
              className="mr-1.5 inline-block h-2.5 w-2.5 border border-black"
              style={{ backgroundColor: color }}
            />
            {label}
            <span className="ml-1 font-mono text-[10px]">({count})</span>
          </button>
        );
      })}
    </div>
  );
}
