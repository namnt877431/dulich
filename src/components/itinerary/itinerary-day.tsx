"use client";

import { useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Car, Check, EllipsisVertical, Navigation, Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { placeCategory } from "@/lib/constants/categories";
import { describeLegs, type RouteLeg } from "@/lib/hooks/use-route-legs";
import type { ItineraryItem } from "@/lib/types/database";
import { cn } from "@/lib/utils";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { getDayDateLabel, getItemTimeStatus, type TimeStatus } from "@/lib/utils/time-status";

/** Id vùng thả của một ngày trống: `day-3` */
export const DAY_DROP_PREFIX = "day-";

interface ItineraryDayProps {
  day: number;
  items: ItineraryItem[];
  legs: RouteLeg[];
  startDate: string;
  now: number;
  /** Ngày nằm sau ngày về của chuyến */
  outside: boolean;
  canEdit: boolean;
  onAdd: (day: number) => void;
  onEdit: (item: ItineraryItem) => void;
  onDelete: (id: string) => void | Promise<void>;
}

export function ItineraryDay({
  day,
  items,
  legs,
  startDate,
  now,
  outside,
  canEdit,
  onAdd,
  onEdit,
  onDelete,
}: ItineraryDayProps) {
  // Ngày đã có mục thì thả lên từng mục; chỉ ngày trống mới cần vùng thả riêng
  const { setNodeRef, isOver } = useDroppable({
    id: `${DAY_DROP_PREFIX}${day}`,
    disabled: items.length > 0,
  });

  return (
    <section
      id={`ngay-${day}`}
      data-day={day}
      className="brutal-card scroll-mt-36 p-3.5 sm:p-5 md:scroll-mt-24"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0">
          <span className="brutal-heading mr-2 text-lg sm:text-xl">Ngày {day}</span>
          <span className="whitespace-nowrap text-sm text-[#123640]/80">
            {getDayDateLabel(day, startDate).slice(0, -5)}
          </span>
          {outside ? (
            <span className="block text-sm font-semibold text-[#B93C0A]">Sau ngày về của chuyến</span>
          ) : null}
        </h2>
        {canEdit ? (
          <button
            type="button"
            onClick={() => onAdd(day)}
            className={cn(
              "min-h-10 shrink-0 gap-1.5 px-4 text-sm",
              items.length > 0 ? "brutal-btn" : "brutal-btn-lime"
            )}
          >
            <Plus className="size-4" strokeWidth={2.5} aria-hidden />
            Thêm mục
          </button>
        ) : null}
      </div>

      <div ref={setNodeRef}>
        {items.length === 0 ? (
          <p
            className={cn(
              "rounded-2xl text-sm text-[#123640]/75 transition-[background-color,padding]",
              isOver && "bg-white/70 p-4 font-semibold text-[#B93C0A]"
            )}
          >
            {isOver ? "Thả vào ngày này" : "Còn trống"}
          </p>
        ) : (
          <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <ol className="mt-2 sm:mt-4">
              {items.map((item, index) => (
                <TimelineItem
                  key={item.id}
                  item={item}
                  status={getItemTimeStatus(day, item.start_time, item.end_time, startDate, now)}
                  leg={legs.find((l) => l.toId === item.id)}
                  first={index === 0}
                  last={index === items.length - 1}
                  canEdit={canEdit}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
            </ol>
          </SortableContext>
        )}
      </div>
    </section>
  );
}

const iconButton =
  "grid size-10 shrink-0 place-items-center rounded-full bg-white/60 transition-colors hover:bg-white";

function TimelineItem({
  item,
  status,
  leg,
  first,
  last,
  canEdit,
  onEdit,
  onDelete,
}: {
  item: ItineraryItem;
  status: TimeStatus;
  leg?: RouteLeg;
  first: boolean;
  last: boolean;
  canEdit: boolean;
  onEdit: (item: ItineraryItem) => void;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !canEdit,
  });

  const category = placeCategory(item.category);
  const Icon = category.icon;
  const href = googleMapsNavigationHref(item.google_maps_url, item.latitude, item.longitude);
  const past = status === "past";
  const active = status === "active";
  const start = item.start_time?.slice(0, 5);
  const end = item.end_time?.slice(0, 5);
  const node = cn(
    "relative grid size-10 place-items-center rounded-full",
    past ? "bg-[#E9E6DF] text-[#123640]/70" : category.bg,
    active && "ring-4 ring-[#D64C15]"
  );

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("relative", isDragging && "z-10")}
    >
      {/* Đường nối các điểm, chạy sau lưng nút tròn */}
      {first && last ? null : (
        <span
          aria-hidden
          className={cn(
            "absolute left-5 w-0.5 -translate-x-1/2 bg-[#123640]/15 sm:left-[5.75rem]",
            first ? "top-6" : "top-0",
            last ? "h-11" : "bottom-0"
          )}
        />
      )}

      {leg ? (
        <p className="flex min-h-6 items-center gap-1.5 pl-[3.25rem] text-xs tabular-nums text-[#123640]/75 sm:pl-[7.75rem]">
          <Car className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
          {describeLegs([leg])}
          {first ? " từ điểm trước" : ""}
        </p>
      ) : first ? null : (
        <div className="h-2" />
      )}

      <div
        className={cn(
          "grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-start gap-x-3 rounded-2xl sm:grid-cols-[3.75rem_2.5rem_minmax(0,1fr)_auto]",
          isDragging && "bg-white/80 shadow-xl"
        )}
      >
        <p className="hidden pt-2 text-right text-sm tabular-nums leading-tight sm:block">
          <span className={cn("block font-semibold", past && "text-[#123640]/70")}>{start ?? ""}</span>
          {end ? <span className="text-[#123640]/70">{end}</span> : null}
        </p>

        {canEdit ? (
          <button
            type="button"
            className={cn(node, "cursor-grab touch-none active:cursor-grabbing")}
            title="Kéo để đổi thứ tự hoặc chuyển ngày"
            {...attributes}
            {...listeners}
            aria-label={`Kéo để đổi chỗ: ${item.title}`}
          >
            <Icon className="size-[1.1rem]" strokeWidth={2} aria-hidden />
          </button>
        ) : (
          <span className={node}>
            <Icon className="size-[1.1rem]" strokeWidth={2} aria-hidden />
          </span>
        )}

        <div className="min-w-0 pt-0.5">
          <p className={cn("break-words font-semibold leading-snug", past && "text-[#123640]/75")}>
            {item.title}
            {past ? (
              <>
                <Check className="ml-1.5 inline size-4 align-[-0.15em] text-[#0B6E63]" strokeWidth={2.5} aria-hidden />
                <span className="sr-only">, đã đi</span>
              </>
            ) : null}
          </p>
          <p className="line-clamp-2 text-sm text-[#123640]/80">
            {start || end ? (
              <span className="font-medium tabular-nums sm:hidden">
                {start ?? ""}
                {end ? ` đến ${end}` : ""},{" "}
              </span>
            ) : null}
            {active ? (
              <span className="font-semibold text-[#B93C0A]">Đang diễn ra, </span>
            ) : null}
            <span className="break-words">{item.location_name || category.label}</span>
          </p>
          {item.description ? (
            <p className="mt-1 line-clamp-3 whitespace-pre-line break-words text-sm">
              {item.description}
            </p>
          ) : null}
        </div>

        <div className="flex gap-1.5">
          {href ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={iconButton}
              aria-label={`Chỉ đường tới ${item.title}`}
              title="Chỉ đường"
            >
              <Navigation className="size-[1.05rem]" strokeWidth={2} aria-hidden />
            </a>
          ) : null}
          {canEdit ? (
            <DropdownMenu>
              <DropdownMenuTrigger className={iconButton} aria-label={`Sửa hoặc xóa ${item.title}`}>
                <EllipsisVertical className="size-[1.05rem]" strokeWidth={2} aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-36">
                <DropdownMenuItem className="min-h-10 gap-2" onClick={() => onEdit(item)}>
                  <Pencil className="size-4" strokeWidth={2} aria-hidden />
                  Sửa
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="min-h-10 gap-2 text-[#B42318]"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="size-4" strokeWidth={2} aria-hidden />
                  Xóa
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      <ConfirmDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Xóa mục lịch trình?"
        description={`“${item.title}” sẽ bị gỡ khỏi lịch.`}
        confirmLabel="Xóa mục"
        onConfirm={() => onDelete(item.id)}
      />
    </li>
  );
}
