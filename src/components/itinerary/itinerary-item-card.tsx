"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Pencil, Trash2, Clock, MapPin, Map } from "lucide-react";
import type { ItineraryItem } from "@/lib/types/database";
import type { TimeStatus } from "@/lib/utils/time-status";
import { cn } from "@/lib/utils";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";

const CATEGORY_STYLES: Record<ItineraryItem["category"], { bg: string; label: string }> = {
  transport: { bg: "bg-[#7DD3FC]/70", label: "Di chuyển" },
  accommodation: { bg: "bg-[#FDBA74]/70", label: "Chỗ ở" },
  activity: { bg: "bg-[#5EEAD4]/70", label: "Hoạt động" },
  food: { bg: "bg-[#F9A8D4]/70", label: "Ẩm thực" },
  other: { bg: "bg-gray-300", label: "Khác" },
};

const STATUS_STYLES: Record<TimeStatus, { border: string; bg: string; dot: string; label: string }> = {
  upcoming: {
    border: "border-[#7DD3FC]",
    bg: "bg-sky-50/70",
    dot: "bg-[#7DD3FC]/70",
    label: "Chưa đi",
  },
  active: {
    border: "border-[#FDBA74]",
    bg: "bg-orange-50/70",
    dot: "bg-[#FDBA74]/70",
    label: "Đang diễn ra",
  },
  past: {
    border: "border-white/70",
    bg: "bg-white/40",
    dot: "bg-gray-400",
    label: "Đã đi",
  },
};

interface ItineraryItemCardProps {
  item: ItineraryItem;
  status: TimeStatus;
  onEdit: (item: ItineraryItem) => void;
  onDelete: (id: string) => void | Promise<void>;
}

export function ItineraryItemCard({
  item,
  status,
  onEdit,
  onDelete,
}: ItineraryItemCardProps) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const ss = STATUS_STYLES[status];
  const cat = CATEGORY_STYLES[item.category];
  const mapsHref = googleMapsNavigationHref(
    item.google_maps_url,
    item.latitude,
    item.longitude
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex flex-col gap-3 border p-3 brutal-shadow-sm sm:flex-row sm:items-start sm:gap-3 rounded-lg",
        ss.border,
        ss.bg,
        status === "past" && "opacity-60",
        isDragging && "opacity-50 z-50"
      )}
    >
      <div className="flex min-w-0 flex-1 gap-2">
        <div className="flex shrink-0 flex-col items-center gap-1 self-start pt-0.5">
          <button
            type="button"
            className="cursor-grab touch-none text-gray-500 hover:text-[#0F2A33] active:cursor-grabbing"
            {...attributes}
            {...listeners}
          >
            <GripVertical size={20} strokeWidth={2.5} />
          </button>
          <div
            className={cn(
              "hidden h-2.5 w-2.5 border border-white/70/30 sm:block rounded-lg",
              ss.dot
            )}
            title={ss.label}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <p
            className={cn(
              "font-bold text-sm leading-snug break-words",
              status === "past" && "line-through text-gray-500"
            )}
          >
            {item.title}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <span className={cn("brutal-badge text-[#0F2A33] text-[10px] sm:text-xs", ss.dot)}>
              {ss.label}
            </span>
            <span className={cn("brutal-badge text-[#0F2A33] text-[10px] sm:text-xs", cat.bg)}>
              {cat.label}
            </span>
          </div>

          {(item.start_time || item.end_time) && (
            <div className="flex items-start gap-1 text-xs text-gray-600">
              <Clock size={12} strokeWidth={2.5} className="mt-0.5 shrink-0" />
              <span className="break-all">
                {item.start_time?.slice(0, 5) ?? "—"}
                {" — "}
                {item.end_time?.slice(0, 5) ?? "—"}
              </span>
            </div>
          )}

          {item.location_name && (
            <div className="flex items-start gap-1 text-xs text-gray-600">
              <MapPin size={12} strokeWidth={2.5} className="mt-0.5 shrink-0" />
              <span className="break-words">{item.location_name}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-row flex-nowrap items-start justify-end gap-1 pt-0.5">
        <button
          type="button"
          onClick={() => onEdit(item)}
          className="p-1.5 border border-white/70 bg-[#FDE68A]/70 brutal-shadow-sm hover:brutal-pressed active:brutal-pressed transition-all duration-100 rounded-lg"
        >
          <Pencil size={14} strokeWidth={2.5} />
        </button>
        {mapsHref ? (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex p-1.5 border border-white/70 bg-[#5EEAD4]/70 brutal-shadow-sm hover:brutal-pressed active:brutal-pressed transition-all duration-100 text-[#0F2A33] rounded-lg"
            aria-label="Chỉ đường trên Google Maps"
          >
            <Map size={14} strokeWidth={2.5} className="text-[#0F2A33]" />
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          className="p-1.5 border border-white/70 bg-red-400 brutal-shadow-sm hover:brutal-pressed active:brutal-pressed transition-all duration-100 rounded-lg"
          aria-label="Xóa mục"
        >
          <Trash2 size={14} strokeWidth={2.5} />
        </button>
      </div>

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Xóa mục lịch trình?"
        description={`“${item.title}” sẽ bị gỡ khỏi lịch.`}
        confirmLabel="Xóa mục"
        onConfirm={() => onDelete(item.id)}
      />
    </div>
  );
}
