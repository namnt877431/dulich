"use client";

import { useState } from "react";
import { PiggyBank, Scale } from "lucide-react";
import { updateTripExpenseModeAction } from "@/app/actions/trips";
import { FieldError } from "@/components/ui/form-kit";
import { useTrip } from "@/components/trips/trip-data";
import type { ExpenseMode } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const MODES = [
  {
    id: "splitwise",
    label: "Từng khoản",
    icon: Scale,
    hint: "Ghi ai trả khoản nào, app tính ai cần trả ai",
  },
  {
    id: "common_fund",
    label: "Quỹ chung",
    icon: PiggyBank,
    hint: "Cả nhóm góp trước, chi thì trừ vào quỹ",
  },
] as const;

export function ExpenseModeSwitch() {
  const { tripId, trip, canEdit, setTrip, refresh } = useTrip();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const mode = MODES.find((m) => m.id === trip.expense_mode) ?? MODES[0];

  async function change(next: ExpenseMode) {
    if (next === mode.id) return;
    setError("");
    setSaving(true);
    setTrip((prev) => ({ ...prev, expense_mode: next }));
    const { error } = await updateTripExpenseModeAction(tripId, next).catch(() => ({
      error: { message: "Không kết nối được máy chủ. Vui lòng thử lại." },
    }));
    if (error) {
      setError(error.message);
      setTrip((prev) => ({ ...prev, expense_mode: mode.id }));
    }
    await refresh("trip").catch(() => {});
    setSaving(false);
  }

  return (
    <section className="brutal-card px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div>
          <h2 className="text-sm font-semibold">Cách chia</h2>
          <p className="text-sm text-[#123640]/80">{mode.hint}</p>
        </div>
        <div
          className="grid shrink-0 grid-cols-2 gap-1 rounded-full bg-[#123640]/10 p-1 sm:w-72"
          role="group"
          aria-label="Cách chia chi phí"
        >
          {MODES.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              disabled={!canEdit || saving}
              aria-pressed={mode.id === id}
              onClick={() => void change(id)}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors",
                mode.id === id ? "brutal-shadow-sm bg-white" : "text-[#123640]/80 hover:bg-white/40"
              )}
            >
              <Icon className="size-4 shrink-0" strokeWidth={2} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>
      <FieldError>{error}</FieldError>
    </section>
  );
}
