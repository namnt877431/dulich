"use client";

import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import { Plus } from "lucide-react";
import type { ItineraryItem } from "@/lib/types/database";
import type { RouteSegment } from "@/lib/services/osrm";
import { getItemTimeStatus, getDayDateLabel } from "@/lib/utils/time-status";
import { ItineraryItemCard } from "./itinerary-item-card";
import { RouteConnector } from "./route-connector";

const DAY_COLORS = [
  "bg-[#A3E635]",
  "bg-[#60A5FA]",
  "bg-[#FB923C]",
  "bg-[#F472B6]",
  "bg-[#FACC15]",
];

export interface RouteMap {
  [key: string]: { route: RouteSegment | null; loading: boolean };
}

interface ItineraryDayProps {
  dayNumber: number;
  items: ItineraryItem[];
  routeMap: RouteMap;
  tripStartDate: string;
  prevDayLastItemId?: string;
  onAddItem: (dayNumber: number) => void;
  onDeleteItem: (id: string) => void | Promise<void>;
  onUpdateItem: (item: ItineraryItem) => void;
}

export function ItineraryDay({
  dayNumber,
  items,
  routeMap,
  tripStartDate,
  prevDayLastItemId,
  onAddItem,
  onDeleteItem,
  onUpdateItem,
}: ItineraryDayProps) {
  const droppableId = `day-${dayNumber}`;
  const { setNodeRef, isOver } = useDroppable({ id: droppableId });

  const badgeColor = DAY_COLORS[(dayNumber - 1) % DAY_COLORS.length];
  const sortedItems = [...items].sort((a, b) => a.sort_order - b.sort_order);
  const itemIds = sortedItems.map((item) => item.id);

  return (
    <div className="brutal-card p-0 overflow-hidden">
      <div className="flex flex-col gap-3 border-b-[3px] border-black bg-gray-50 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className={`brutal-badge ${badgeColor} text-black text-sm`}>
            NGÀY {dayNumber}
          </span>
          {tripStartDate && (
            <span className="text-xs font-bold break-words text-gray-600">
              {getDayDateLabel(dayNumber, tripStartDate)}
            </span>
          )}
          <span className="text-xs font-bold uppercase text-gray-500">
            {items.length} mục
          </span>
        </div>
        <button
          type="button"
          onClick={() => onAddItem(dayNumber)}
          className="brutal-btn-lime flex w-full items-center justify-center gap-1 px-3 py-2 text-xs sm:w-auto sm:shrink-0 sm:py-1"
        >
          <Plus size={14} strokeWidth={2.5} />
          THÊM MỤC
        </button>
      </div>

      <div ref={setNodeRef} className="p-3 sm:p-4">
        <SortableContext
          items={itemIds}
          strategy={verticalListSortingStrategy}
        >
          {sortedItems.length > 0 ? (
            <div className="flex flex-col">
              {sortedItems.map((item, idx) => {
                const prevId = idx > 0 ? sortedItems[idx - 1]?.id : prevDayLastItemId;
                const routeKey = prevId ? `${prevId}→${item.id}` : "";
                const routeInfo = prevId ? routeMap[routeKey] : undefined;

                const status = tripStartDate
                  ? getItemTimeStatus(item.day_number, item.start_time, item.end_time, tripStartDate)
                  : "upcoming";

                return (
                  <div key={item.id}>
                    {routeInfo && (
                      <RouteConnector
                        route={routeInfo.route}
                        loading={routeInfo.loading}
                        status={status}
                      />
                    )}
                    <ItineraryItemCard
                      item={item}
                      status={status}
                      onEdit={onUpdateItem}
                      onDelete={onDeleteItem}
                    />
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              className={`border-2 border-dashed border-gray-400 p-8 text-center transition-colors ${
                isOver ? "border-black bg-lime-50" : ""
              }`}
            >
              <p className="font-bold text-gray-400 uppercase text-sm">
                Chưa có mục nào — kéo thả vào đây hoặc thêm mới
              </p>
            </div>
          )}
        </SortableContext>
      </div>
    </div>
  );
}
