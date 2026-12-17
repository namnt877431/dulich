"use client";

import { useState } from "react";
import { DialogActions } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { daysBetween, tripDatesError } from "@/lib/utils/trip-dates";
import { addDaysToKey } from "@/lib/utils/vn-time";
import { tripSchema } from "@/lib/validations";

export interface TripFormValues {
  name: string;
  description: string;
  start_date: string;
  end_date: string;
}

interface TripFormProps {
  initial?: TripFormValues;
  submitLabel: string;
  busyLabel: string;
  /** Trả về thông báo lỗi, hoặc null nếu đã lưu */
  onSubmit: (values: TripFormValues) => Promise<string | null>;
  /** Phần thêm dưới ô ngày, ví dụ cách xử lý lịch trình khi đổi ngày */
  children?: (values: TripFormValues) => React.ReactNode;
}

const EMPTY: TripFormValues = { name: "", description: "", start_date: "", end_date: "" };

export function TripForm({ initial = EMPTY, submitLabel, busyLabel, onSubmit, children }: TripFormProps) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<TripFormValues>) => setValues((prev) => ({ ...prev, ...patch }));

  function changeStart(start: string) {
    const { start_date, end_date } = values;
    // Ngày đi vượt quá ngày về: dời ngày về theo, giữ nguyên số ngày của chuyến
    const length = start_date && end_date ? Math.max(0, daysBetween(start_date, end_date)) : 0;
    const push = start && end_date && start > end_date;
    set({ start_date: start, ...(push ? { end_date: addDaysToKey(start, length) } : {}) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = tripSchema.safeParse(values);
    const found: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
    } else {
      const dateError = tripDatesError(values.start_date, values.end_date);
      if (dateError) found.end_date = dateError;
    }
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    const error = await onSubmit(values).catch(() => "Không kết nối được máy chủ. Vui lòng thử lại.");
    setSaving(false);
    if (error) setErrors({ form: error });
  }

  const length =
    values.start_date && values.end_date && !tripDatesError(values.start_date, values.end_date)
      ? daysBetween(values.start_date, values.end_date) + 1
      : null;

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Field id="trip-name" label="Tên chuyến đi" error={errors.name}>
        <Input
          id="trip-name"
          name="name"
          value={values.name}
          onChange={(e) => set({ name: e.target.value })}
          maxLength={100}
          placeholder="VD: Hè ở Đà Nẵng"
          className="brutal-input h-12 px-4 md:text-base"
        />
      </Field>
      <Field id="trip-description" label="Mô tả" error={errors.description}>
        <Textarea
          id="trip-description"
          name="description"
          value={values.description}
          onChange={(e) => set({ description: e.target.value })}
          maxLength={500}
          placeholder="Chuyến đi này về gì?"
          className="brutal-input px-4 py-3 md:text-base"
          rows={2}
        />
      </Field>

      <div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Field id="trip-start" label="Ngày đi" error={errors.start_date}>
            <Input
              id="trip-start"
              name="start_date"
              type="date"
              value={values.start_date}
              onChange={(e) => changeStart(e.target.value)}
              className="brutal-input h-12 min-w-0 px-3 md:text-base"
            />
          </Field>
          <Field id="trip-end" label="Ngày về" error={errors.end_date}>
            <Input
              id="trip-end"
              name="end_date"
              type="date"
              value={values.end_date}
              min={values.start_date || undefined}
              onChange={(e) => set({ end_date: e.target.value })}
              className="brutal-input h-12 min-w-0 px-3 md:text-base"
            />
          </Field>
        </div>
        {length ? <p className="mt-2 text-sm text-[#123640]/80">Chuyến đi dài {length} ngày.</p> : null}
      </div>

      {children?.(values)}

      {errors.form ? (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {errors.form}
        </p>
      ) : null}

      <DialogActions>
        <button
          type="submit"
          disabled={saving}
          className={cn("brutal-btn-lime min-h-12 w-full text-base", saving && "cursor-not-allowed opacity-70")}
        >
          {saving ? busyLabel : submitLabel}
        </button>
      </DialogActions>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-sm font-semibold">
        {label}
      </Label>
      {children}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
