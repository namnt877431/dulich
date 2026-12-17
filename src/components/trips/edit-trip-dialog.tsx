"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil } from "lucide-react";
import { updateTripAction } from "@/app/actions/trips";
import { useTrip } from "@/components/trips/trip-data";
import { TripForm, type TripFormValues } from "@/components/trips/trip-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { daysBetween, tripDatesError } from "@/lib/utils/trip-dates";
import { formatDateKey } from "@/lib/utils/vn-time";

type ItemMode = "follow" | "keep";

/** Sửa tên, mô tả và thời gian của chuyến. */
export function EditTripDialog({ className }: { className?: string }) {
  const router = useRouter();
  const { tripId, trip, items, setTrip, refresh } = useTrip();
  const [open, setOpen] = useState(false);
  /** null: theo gợi ý của `defaultMode` */
  const [picked, setPicked] = useState<ItemMode | null>(null);

  // Vẫn chừng ấy ngày nghĩa là dời cả chuyến; dài ra hay ngắn lại nghĩa là thêm bớt ngày ở đầu
  const defaultMode = (v: TripFormValues): ItemMode =>
    daysBetween(v.start_date, v.end_date) === daysBetween(trip.start_date, trip.end_date)
      ? "follow"
      : "keep";

  function itemEffects(v: TripFormValues) {
    if (tripDatesError(v.start_date, v.end_date) || items.length === 0) return null;
    const shift = daysBetween(v.start_date, trip.start_date);
    const mode = picked ?? defaultMode(v);
    const length = daysBetween(v.start_date, v.end_date) + 1;
    const days = items.map((i) => i.day_number + (mode === "keep" ? shift : 0));
    return {
      startMoved: shift !== 0,
      mode,
      before: days.filter((d) => d < 1).length,
      after: days.filter((d) => d > length).length,
    };
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setPicked(null);
      }}
    >
      <DialogTrigger className={className}>
        <Pencil className="size-4" strokeWidth={2} aria-hidden />
        <span className="max-md:sr-only">Sửa chuyến đi</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sửa chuyến đi</DialogTitle>
          <DialogDescription className="sr-only">
            Đổi tên, mô tả, ngày đi và ngày về.
          </DialogDescription>
        </DialogHeader>
        <TripForm
          initial={{
            name: trip.name,
            description: trip.description ?? "",
            start_date: trip.start_date,
            end_date: trip.end_date,
          }}
          submitLabel="Lưu thay đổi"
          busyLabel="Đang lưu"
          onSubmit={async (values) => {
            const { data, error } = await updateTripAction(tripId, {
              ...values,
              keepItemDates: (picked ?? defaultMode(values)) === "keep",
            });
            if (error) return error.message;
            setTrip(data);
            setOpen(false);
            void refresh("itinerary");
            router.refresh();
            return null;
          }}
        >
          {(values) => {
            const effect = itemEffects(values);
            if (!effect) return null;
            return (
              <>
                {effect.startMoved ? (
                  <fieldset className="space-y-2">
                    <legend className="mb-1.5 text-sm font-semibold">
                      {items.length} mục trong lịch trình
                    </legend>
                    <ModeOption
                      checked={effect.mode === "follow"}
                      onSelect={() => setPicked("follow")}
                      title="Dời theo chuyến đi"
                      hint={`Ngày 1 thành ${formatDateKey(values.start_date)}`}
                    />
                    <ModeOption
                      checked={effect.mode === "keep"}
                      onSelect={() => setPicked("keep")}
                      title="Giữ nguyên ngày của từng mục"
                      hint="Dùng khi chỉ thêm hoặc bớt ngày ở đầu chuyến"
                    />
                  </fieldset>
                ) : null}
                {effect.before > 0 ? (
                  <Warning>{effect.before} mục nằm trước ngày đi mới sẽ dồn vào ngày 1.</Warning>
                ) : null}
                {effect.after > 0 ? (
                  <Warning>
                    {effect.after} mục nằm sau ngày về mới. Các mục này vẫn còn trong lịch trình để
                    bạn dời lại.
                  </Warning>
                ) : null}
              </>
            );
          }}
        </TripForm>
      </DialogContent>
    </Dialog>
  );
}

function ModeOption({
  checked,
  onSelect,
  title,
  hint,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-[#D64C15]",
        checked ? "bg-white" : "bg-white/40 hover:bg-white/60"
      )}
    >
      <input
        type="radio"
        name="item-mode"
        checked={checked}
        onChange={onSelect}
        className="mt-1 size-4 shrink-0 accent-[#D64C15]"
      />
      <span className="text-sm">
        <span className="block font-semibold">{title}</span>
        <span className="block text-[#123640]/80">{hint}</span>
      </span>
    </label>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="rounded-2xl bg-[#FFE9C7] px-4 py-3 text-sm">
      {children}
    </p>
  );
}
