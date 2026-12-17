"use client";

import { useState } from "react";
import { addToTripFundAction, updateTripFundAction } from "@/app/actions/trips";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ChoiceChips, fieldClass, FormAlert, FormField } from "@/components/ui/form-kit";
import { useTrip } from "@/components/trips/trip-data";
import { cn } from "@/lib/utils";
import { formatShortVND, formatVND } from "@/lib/utils/money";

const PER_PERSON = [500_000, 1_000_000, 2_000_000];
type Way = "each" | "sum" | "total";

const digitsOf = (text: string) => text.replace(/\D/g, "").slice(0, 11);
const grouped = (digits: string) => (digits ? new Intl.NumberFormat("vi-VN").format(Number(digits)) : "");

/** Góp thêm tiền vào quỹ chung, hoặc sửa lại tổng khi nhập nhầm. */
export function FundDialog({ children }: { children: React.ReactElement }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Góp quỹ</DialogTitle>
        </DialogHeader>
        <FundForm onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function FundForm({ onDone }: { onDone: () => void }) {
  const { tripId, trip, members, refresh } = useTrip();
  const current = Number(trip.common_fund_initial ?? 0);
  const people = members.length;
  const [way, setWay] = useState<Way>("each");
  const [digits, setDigits] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const value = digits ? Number(digits) : 0;
  const adding = way === "each" ? value * people : value;
  const after = way === "total" ? value : current + adding;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!digits || (way !== "total" && value === 0)) {
      setError("Nhập số tiền góp");
      return;
    }
    setError("");
    setSaving(true);
    const { error } = await (
      way === "total" ? updateTripFundAction(tripId, value) : addToTripFundAction(tripId, adding)
    ).catch(() => ({ error: { message: "Không kết nối được máy chủ. Vui lòng thử lại." } }));
    if (error) {
      setError(error.message);
      setSaving(false);
      return;
    }
    await refresh("trip").catch(() => {});
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <ChoiceChips
        legend="Cách nhập"
        name="fund-way"
        options={[
          { value: "each", label: "Mỗi người góp" },
          { value: "sum", label: "Góp một khoản" },
          ...(current > 0 ? [{ value: "total", label: "Sửa tổng quỹ" }] : []),
        ]}
        selected={(v) => v === way}
        onToggle={(v) => {
          setWay(v as Way);
          setDigits(v === "total" ? String(Math.round(current)) : "");
          setError("");
        }}
      />
      <div>
        <FormField
          id="fund-amount"
          label={
            way === "each" ? "Số tiền mỗi người" : way === "sum" ? "Số tiền góp thêm" : "Tổng tiền đã góp"
          }
        >
          <div className="relative">
            <input
              id="fund-amount"
              inputMode="numeric"
              autoComplete="off"
              value={grouped(digits)}
              onChange={(e) => setDigits(digitsOf(e.target.value))}
              placeholder="0"
              className={cn(fieldClass, "pr-10 text-lg font-semibold tabular-nums md:text-lg")}
            />
            <span className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center" aria-hidden>
              ₫
            </span>
          </div>
        </FormField>
        {way === "each" ? (
          <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Chọn nhanh">
            {PER_PERSON.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={value === n}
                onClick={() => setDigits(String(n))}
                className={cn(
                  "min-h-11 rounded-full text-sm font-semibold tabular-nums transition-colors",
                  value === n ? "bg-[#D64C15] text-white" : "bg-white/75 hover:bg-white"
                )}
              >
                {formatShortVND(n)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <FormAlert>{error}</FormAlert>
      <DialogActions>
        <p className="mb-2 text-center text-sm" aria-live="polite">
          {way === "each" && value > 0 ? `${people} người góp ${formatShortVND(adding)}, ` : ""}
          {way === "each" && value > 0 ? "quỹ" : "Quỹ"} sẽ có <strong className="tabular-nums">{formatVND(after)}</strong>
        </p>
        <button
          type="submit"
          disabled={saving}
          className="brutal-btn-lime min-h-12 w-full px-5 disabled:opacity-60"
        >
          {saving ? "Đang lưu" : way === "total" ? "Lưu tổng quỹ" : "Góp quỹ"}
        </button>
      </DialogActions>
    </form>
  );
}
