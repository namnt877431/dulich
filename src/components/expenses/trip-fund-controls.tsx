"use client";

import { useEffect, useState } from "react";
import {
  PiggyBank,
  Scale,
  AlertTriangle,
  Save,
  ChevronDown,
} from "lucide-react";
import { updateTripExpenseModeAction, updateTripFundAction } from "@/app/actions/trips";
import type { ExpenseMode } from "@/lib/types/database";
import {
  COMMON_FUND_LOW_THRESHOLD_VND,
  SUGGESTED_FUND_PER_MEMBER_VND,
} from "@/lib/constants/trip-fund";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

function formatVndIntegerInput(n: number): string {
  return new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(
    Math.round(n)
  );
}

function parseVndIntegerInput(value: string): number {
  const digits = value.replace(/\D/g, "");
  if (!digits) return Number.NaN;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function TripFundControls({
  tripId,
  expenseMode,
  commonFundInitial,
  totalSpentVnd,
  memberCount,
  canEdit,
  onUpdated,
}: {
  tripId: string;
  expenseMode: ExpenseMode;
  commonFundInitial: number;
  totalSpentVnd: number;
  memberCount: number;
  canEdit: boolean;
  onUpdated: () => void;
}) {
  const [mode, setMode] = useState<ExpenseMode>(expenseMode);
  const [fundInput, setFundInput] = useState(() =>
    formatVndIntegerInput(commonFundInitial)
  );
  const [savingMode, setSavingMode] = useState(false);
  const [savingFund, setSavingFund] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Chi tiết chỉnh quỹ (ô nhập + nút) — ẩn khi thu gọn. */
  const [fundDetailsOpen, setFundDetailsOpen] = useState(false);

  useEffect(() => {
    setMode(expenseMode);
  }, [expenseMode]);

  useEffect(() => {
    setFundInput(formatVndIntegerInput(commonFundInitial));
  }, [commonFundInitial]);

  const initial = Math.round(commonFundInitial);
  const spent = Math.round(totalSpentVnd);
  const remaining = initial - spent;
  const isCommon = mode === "common_fund";

  const showLowAlert =
    expenseMode === "common_fund" &&
    remaining >= 0 &&
    remaining < COMMON_FUND_LOW_THRESHOLD_VND;

  const showOverAlert = expenseMode === "common_fund" && remaining < 0;

  async function saveMode(next: ExpenseMode) {
    if (!canEdit) return;
    setError(null);
    setSavingMode(true);
    try {
      const { error: err } = await updateTripExpenseModeAction(tripId, next);
      if (err) throw new Error(err.message);
      onUpdated();
    } catch (e) {
      setError(
        e instanceof Error && e.message ? e.message : "Không lưu được kiểu chi phí."
      );
      setMode(expenseMode);
    } finally {
      setSavingMode(false);
    }
  }

  async function saveFundAmount() {
    if (!canEdit) return;
    const n = parseVndIntegerInput(fundInput);
    if (!Number.isFinite(n) || n < 0) {
      setError("Số quỹ không hợp lệ.");
      return;
    }
    setError(null);
    setSavingFund(true);
    try {
      const { error: err } = await updateTripFundAction(tripId, n);
      if (err) throw new Error(err.message);
      onUpdated();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Không lưu được quỹ.");
    } finally {
      setSavingFund(false);
    }
  }

  function applySuggestedPerMember() {
    const total = memberCount * SUGGESTED_FUND_PER_MEMBER_VND;
    setFundInput(formatVndIntegerInput(total));
  }

  return (
    <div className="space-y-3">
      {showOverAlert && (
        <div
          role="alert"
          className="border border-white/70 bg-orange-600 text-white px-4 py-4 brutal-shadow-lg rounded-lg"
        >
          <div className="flex items-center justify-center gap-2">
            <AlertTriangle className="size-7 shrink-0" strokeWidth={2.5} />
            <p className="brutal-heading text-lg md:text-xl text-center leading-tight">
              Quỹ âm — chi vượt nồi cơm!
            </p>
          </div>
          <p className="text-center text-sm font-bold mt-2">
            Thiếu {formatVND(Math.abs(remaining))} so với quỹ đã khai báo. Đóng thêm
            hoặc cập nhật tổng quỹ.
          </p>
        </div>
      )}

      {showLowAlert && (
        <div
          role="alert"
          className="relative border border-white/70 bg-red-600 text-white px-4 py-5 brutal-shadow-lg animate-pulse rounded-lg"
        >
          <p className="brutal-heading text-lg sm:text-2xl text-center leading-tight">
            Quỹ sắp cạn — đóng thêm tiền!
          </p>
          <p className="text-center text-sm font-bold mt-3 flex flex-wrap items-center justify-center gap-2">
            <span>Còn {formatVND(remaining)}</span>
            <span className="opacity-90">
              (ngưỡng cảnh báo &lt; {formatVND(COMMON_FUND_LOW_THRESHOLD_VND)})
            </span>
          </p>
        </div>
      )}

      <div className="brutal-card border border-white/70 bg-white/70 p-3 sm:p-4 rounded-lg">
        {error && (
          <p className="mb-3 text-xs font-bold text-red-600 border border-red-600 bg-red-50 px-2 py-1.5 sm:text-sm rounded-lg">
            {error}
          </p>
        )}

        <div className="flex flex-row flex-wrap items-center justify-between gap-3">
          <h2 className="brutal-heading text-sm leading-tight sm:text-base min-w-0 flex-1 sm:flex-none">
            Kiểu thanh toán nhóm
          </h2>

          <div
            className="grid w-full max-w-[min(100%,288px)] shrink-0 grid-cols-2 border border-white/70 sm:min-w-[240px] sm:max-w-[288px] sm:border brutal-shadow-sm overflow-hidden max-sm:basis-full max-sm:max-w-none rounded-lg"
            role="group"
            aria-label="Kiểu thanh toán nhóm"
          >
              <button
                type="button"
                disabled={!canEdit || savingMode}
                aria-pressed={mode === "splitwise"}
                className={cn(
                  "flex min-h-[40px] items-center justify-center gap-1.5 border-r border-white/70 px-2 py-2 text-center transition-colors sm:min-h-[44px] sm:border-r",
                  mode === "splitwise"
                    ? "bg-[#FDE68A]/70"
                    : "bg-white/70 hover:bg-white/90 active:brutal-pressed"
                )}
                onClick={() => {
                  if (mode === "splitwise") return;
                  setMode("splitwise");
                  void saveMode("splitwise");
                }}
              >
                <Scale className="size-3.5 shrink-0 sm:size-4" strokeWidth={2.5} />
                <span className="font-bold text-[10px] leading-none sm:text-xs">
                  Splitwise
                </span>
              </button>
              <button
                type="button"
                disabled={!canEdit || savingMode}
                aria-pressed={mode === "common_fund"}
                className={cn(
                  "flex min-h-[40px] items-center justify-center gap-1.5 px-2 py-2 text-center transition-colors sm:min-h-[44px]",
                  mode === "common_fund"
                    ? "bg-[#5EEAD4]/70"
                    : "bg-white/70 hover:bg-white/90 active:brutal-pressed"
                )}
                onClick={() => {
                  if (mode === "common_fund") return;
                  setMode("common_fund");
                  void saveMode("common_fund");
                }}
              >
                <PiggyBank
                  className="size-3.5 shrink-0 sm:size-4"
                  strokeWidth={2.5}
                />
                <span className="font-bold text-[10px] leading-none sm:text-xs">
                  Quỹ chung
                </span>
              </button>
            </div>
        </div>

        {isCommon && (
          <div className="mt-3 space-y-3">
            <div className="flex min-w-0 items-stretch gap-1.5 sm:gap-2">
                <div className="grid min-w-0 flex-1 grid-cols-3 gap-1.5 font-bold sm:gap-2">
                  <div className="min-w-0 border border-white/70 bg-[#5EEAD4]/40 px-1.5 py-2 sm:px-3 rounded-lg">
                    <p className="text-[8px] leading-tight text-gray-700 sm:text-[10px]">
                      Đã đóng quỹ
                    </p>
                    <p className="brutal-heading mt-0.5 break-words text-xs leading-tight sm:text-base">
                      {formatVND(initial)}
                    </p>
                  </div>
                  <div className="min-w-0 border border-white/70 bg-white/40 px-1.5 py-2 sm:px-3 rounded-lg">
                    <p className="text-[8px] leading-tight text-gray-700 sm:text-[10px]">
                      Đã chi
                    </p>
                    <p className="brutal-heading mt-0.5 break-words text-xs leading-tight sm:text-base">
                      {formatVND(spent)}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "min-w-0 border border-white/70 px-1.5 py-2 sm:px-3 rounded-lg",
                      remaining < 0 && "bg-orange-200",
                      remaining >= 0 &&
                        remaining < COMMON_FUND_LOW_THRESHOLD_VND &&
                        "bg-red-200",
                      remaining >= COMMON_FUND_LOW_THRESHOLD_VND &&
                        "bg-[#0E7490]/70 text-white"
                    )}
                  >
                    <p
                      className={cn(
                        "text-[8px] font-bold leading-tight sm:text-[10px]",
                        remaining >= COMMON_FUND_LOW_THRESHOLD_VND
                          ? "text-white/90"
                          : "text-gray-700"
                      )}
                    >
                      Còn lại
                    </p>
                    <p
                      className={cn(
                        "brutal-heading mt-0.5 break-words text-xs leading-tight sm:text-base",
                        remaining >= COMMON_FUND_LOW_THRESHOLD_VND && "text-white"
                      )}
                    >
                      {formatVND(remaining)}
                    </p>
                  </div>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    aria-expanded={fundDetailsOpen}
                    aria-label={
                      fundDetailsOpen
                        ? "Thu gọn chỉnh sửa quỹ"
                        : "Mở chỉnh sửa quỹ"
                    }
                    onClick={() => setFundDetailsOpen((v) => !v)}
                    className="flex shrink-0 items-center justify-center border border-white/70 bg-white/70 px-1.5 brutal-shadow-sm transition-colors hover:bg-white/40 sm:px-2 rounded-lg"
                  >
                    <ChevronDown
                      strokeWidth={3}
                      className={cn(
                        "size-6 text-[#0F2A33] transition-transform sm:size-7",
                        fundDetailsOpen && "rotate-180"
                      )}
                    />
                  </button>
                )}
            </div>

            {canEdit && fundDetailsOpen ? (
              <>
                <div className="space-y-1">
                  <Label className="font-bold text-[10px] sm:text-xs">
                    Tổng tiền đã đóng vào quỹ (VND)
                  </Label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={fundInput}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      if (digits === "") {
                        setFundInput("");
                        return;
                      }
                      const n = parseInt(digits, 10);
                      if (!Number.isFinite(n) || n > Number.MAX_SAFE_INTEGER)
                        return;
                      setFundInput(formatVndIntegerInput(n));
                    }}
                    placeholder="0"
                    className="brutal-input w-full px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={applySuggestedPerMember}
                    className="brutal-btn flex-1 bg-[#FDE68A]/70 px-3 py-2 text-xs font-bold border border-white/70 sm:flex-initial rounded-lg"
                  >
                    Gợi ý: {memberCount} người ×{" "}
                    {formatVND(SUGGESTED_FUND_PER_MEMBER_VND)}
                  </button>
                  <button
                    type="button"
                    disabled={savingFund}
                    onClick={() => void saveFundAmount()}
                    className="brutal-btn-lime inline-flex flex-1 items-center justify-center gap-1.5 border border-white/70 px-3 py-2 text-xs font-bold disabled:opacity-50 sm:flex-initial rounded-lg"
                  >
                    <Save className="size-4 shrink-0" strokeWidth={2.5} />
                    {savingFund ? "Đang lưu…" : "Lưu số quỹ"}
                  </button>
                </div>
              </>
            ) : !canEdit ? (
              <p className="text-xs font-bold text-gray-500">
                Chỉ chủ / biên tập mới chỉnh số quỹ.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
