"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { PackingSection } from "@/components/prep/packing-section";
import { TripNotes } from "@/components/prep/trip-notes";
import { useTrip } from "@/components/trips/trip-data";
import { cn } from "@/lib/utils";
import { packingFor } from "@/lib/utils/packing";

/** Đồ cần mang và lưu ý trước chuyến đi. */
export function PrepView() {
  const { packing, notes, me } = useTrip();
  /** Chỉ dùng trên màn hình hẹp; màn hình rộng hiện cả hai cột */
  const [view, setView] = useState<"packing" | "notes">(
    useSearchParams().get("xem") === "luu-y" ? "notes" : "packing"
  );
  const mine = packingFor(packing, me.id);

  const tabs = [
    { id: "packing", label: "Đồ cần mang", count: packing.length },
    { id: "notes", label: "Lưu ý", count: notes.length },
  ] as const;

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-3 flex items-center justify-between gap-x-6 sm:mb-6">
        <div>
          <h1 className="brutal-heading text-2xl sm:text-4xl">Chuẩn bị</h1>
          <p className="mt-0.5 text-sm text-[#123640]/85 sm:text-base">
            {mine.total === 0
              ? "Đồ cần mang và những điều cả nhóm cần nhớ"
              : mine.left === 0
                ? "Bạn đã xếp đủ đồ"
                : `Bạn còn ${mine.left} món chưa xếp`}
          </p>
        </div>
        {mine.total > 0 ? (
          <div className="flex w-32 shrink-0 items-center gap-2.5 sm:w-72">
            <div
              role="progressbar"
              aria-label="Đồ bạn đã xếp"
              aria-valuenow={mine.packed}
              aria-valuemin={0}
              aria-valuemax={mine.total}
              className="glass-lens h-4 flex-1 overflow-hidden rounded-full p-[3px]"
            >
              <div
                className="h-full rounded-full bg-[#D64C15] transition-[width] duration-500 motion-reduce:transition-none"
                style={{ width: `${(mine.packed / mine.total) * 100}%` }}
              />
            </div>
            <span className="text-sm font-semibold tabular-nums">
              {mine.packed}/{mine.total}
            </span>
          </div>
        ) : null}
      </header>

      <div
        className="glass-lens mb-3 grid grid-cols-2 gap-1 rounded-full p-1 lg:hidden"
        role="group"
        aria-label="Chọn phần muốn xem"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={view === tab.id}
            onClick={() => setView(tab.id)}
            className={cn(
              "min-h-11 rounded-full px-3 text-sm font-semibold transition-colors",
              view === tab.id ? "brutal-shadow-sm bg-white" : "hover:bg-white/40"
            )}
          >
            {tab.label} <span className="font-normal tabular-nums">({tab.count})</span>
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className={cn("space-y-3 sm:space-y-5", view !== "packing" && "max-lg:hidden")}>
          <PackingSection kind="each" />
          <PackingSection kind="shared" />
        </div>
        <div className={cn(view !== "notes" && "max-lg:hidden")}>
          <TripNotes />
        </div>
      </div>
    </div>
  );
}
