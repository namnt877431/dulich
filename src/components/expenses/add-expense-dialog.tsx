"use client";

import { useState, useMemo, useEffect } from "react";
import { DollarSign } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { expenseSchema } from "@/lib/validations";
import type { ExpenseMode, Profile, TripMember } from "@/lib/types/database";

const CATEGORIES = [
  { value: "transport", label: "Di chuyển" },
  { value: "accommodation", label: "Chỗ ở" },
  { value: "food", label: "Ẩm thực" },
  { value: "activity", label: "Hoạt động" },
  { value: "shopping", label: "Mua sắm" },
  { value: "other", label: "Khác" },
] as const;

const CURRENCIES = [
  { value: "VND", label: "VND" },
  { value: "USD", label: "USD" },
  { value: "EUR", label: "EUR" },
] as const;

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

/** Parse amount from field value (VND may contain . as thousands separator). */
function parseAmountInput(value: string, currency: string): number {
  if (currency === "VND") {
    const digits = value.replace(/\D/g, "");
    if (!digits) return Number.NaN;
    const n = parseInt(digits, 10);
    return Number.isFinite(n) ? n : Number.NaN;
  }
  const normalized = value.replace(/,/g, "").trim();
  if (!normalized) return Number.NaN;
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : Number.NaN;
}

interface AddExpenseDialogProps {
  tripId: string;
  members: (TripMember & { profiles: Profile })[];
  expenseMode?: ExpenseMode;
  /** Người nhập khoản (quỹ chung: coi như trưởng đoàn / người ghi). */
  currentUserId?: string | null;
  onAdded?: () => void;
  children: React.ReactNode;
}

export function AddExpenseDialog({
  tripId,
  members,
  expenseMode = "splitwise",
  currentUserId,
  onAdded,
  children,
}: AddExpenseDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("VND");
  const [category, setCategory] = useState("food");
  const [payerId, setPayerId] = useState(members[0]?.user_id ?? "");
  const [notes, setNotes] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<Set<string>>(
    () => new Set(members.map((m) => m.user_id))
  );

  const isCommonFund = expenseMode === "common_fund";

  useEffect(() => {
    if (!open) return;
    if (isCommonFund && members.length > 0) {
      setSelectedMembers(new Set(members.map((m) => m.user_id)));
      const payer =
        currentUserId && members.some((m) => m.user_id === currentUserId)
          ? currentUserId
          : members[0]!.user_id;
      setPayerId(payer);
    }
  }, [open, isCommonFund, members, currentUserId]);

  const splitAmount = useMemo(() => {
    const num = parseAmountInput(amount, currency);
    if (!Number.isFinite(num) || num <= 0 || selectedMembers.size === 0) return 0;
    return num / selectedMembers.size;
  }, [amount, currency, selectedMembers.size]);

  function toggleMember(userId: string) {
    setSelectedMembers((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        if (next.size > 1) next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  }

  function resetForm() {
    setTitle("");
    setAmount("");
    setCurrency("VND");
    setCategory("food");
    setPayerId(members[0]?.user_id ?? "");
    setNotes("");
    setSelectedMembers(new Set(members.map((m) => m.user_id)));
    setErrors({});
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});

    const splitAmong = isCommonFund
      ? members.map((m) => m.user_id)
      : Array.from(selectedMembers);

    const parsedNum = parseAmountInput(amount, currency);
    const parsed = expenseSchema.safeParse({
      title,
      amount: parsedNum,
      currency,
      category,
      notes: notes || undefined,
      split_among: splitAmong,
    });

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const parsedAmount = parseAmountInput(amount, currency);
      const splitMemberIds = isCommonFund
        ? members.map((m) => m.user_id)
        : Array.from(selectedMembers);
      const perPerson = parsedAmount / splitMemberIds.length;
      const effectivePayerId = isCommonFund
        ? currentUserId && members.some((m) => m.user_id === currentUserId)
          ? currentUserId
          : members[0]!.user_id
        : payerId;

      const { data: expense, error: expenseError } = await supabase
        .from("expenses")
        .insert({
          trip_id: tripId,
          title: parsed.data.title,
          amount: parsedAmount,
          currency,
          payer_id: effectivePayerId,
          category: parsed.data.category,
          notes: parsed.data.notes ?? null,
        })
        .select("id")
        .single();

      if (expenseError) throw expenseError;

      const splits = splitMemberIds.map((userId) => ({
        expense_id: expense.id,
        user_id: userId,
        amount: perPerson,
        is_settled: false,
      }));

      const { error: splitError } = await supabase
        .from("expense_splits")
        .insert(splits);

      if (splitError) throw splitError;

      resetForm();
      setOpen(false);
      onAdded?.();
    } catch (err) {
      console.error("Failed to add expense:", err);
      setErrors({ form: "Thêm chi phí thất bại. Vui lòng thử lại." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger nativeButton={false} render={<div />}>{children}</DialogTrigger>
      <DialogContent
        className="brutal-card border-[3px] border-black rounded-none sm:max-w-md p-0 overflow-y-auto max-h-[90vh]"
        showCloseButton
      >
        <DialogHeader className="p-3 pb-0 sm:p-4 sm:pb-0">
          <DialogTitle className="brutal-heading text-xl flex items-center gap-2">
            <DollarSign className="size-5" strokeWidth={2.5} />
            THÊM CHI PHÍ
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 p-3 sm:p-4">
          {errors.form && (
            <div className="brutal-badge bg-red-200 text-red-800 w-full justify-center py-2">
              {errors.form}
            </div>
          )}

          {isCommonFund && (
            <div className="border-[3px] border-black bg-[#60A5FA]/20 p-3 brutal-shadow-sm">
              <p className="text-xs font-black uppercase text-black">
                Quỹ chung
              </p>
              <p className="text-sm font-bold mt-1 text-gray-800">
                Khoản chi trừ vào nồi cơm chung. Hệ thống vẫn lưu chia đều trong dữ liệu để
                tương thích — không cần chọn người trả hay chia tay.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="font-black uppercase text-xs tracking-wide">
              Tiêu đề
            </Label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ăn trưa, taxi, khách sạn..."
              className="brutal-input w-full px-3 py-2 text-sm"
            />
            {errors.title && (
              <p className="text-red-500 text-xs font-bold">{errors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="font-black uppercase text-xs tracking-wide">
                Số tiền
              </Label>
              {currency === "VND" ? (
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={amount}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "");
                    if (digits === "") {
                      setAmount("");
                      return;
                    }
                    const n = parseInt(digits, 10);
                    if (!Number.isFinite(n) || n > Number.MAX_SAFE_INTEGER) return;
                    setAmount(
                      new Intl.NumberFormat("vi-VN", {
                        maximumFractionDigits: 0,
                      }).format(n)
                    );
                  }}
                  placeholder="0"
                  className="brutal-input w-full px-3 py-2 text-sm"
                />
              ) : (
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  min="0"
                  step="0.01"
                  className="brutal-input w-full px-3 py-2 text-sm"
                />
              )}
              {errors.amount && (
                <p className="text-red-500 text-xs font-bold">
                  {errors.amount}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="font-black uppercase text-xs tracking-wide">
                Tiền tệ
              </Label>
              <Select
                value={currency}
                onValueChange={(v) => {
                  if (!v) return;
                  const num = parseAmountInput(amount, currency);
                  setCurrency(v);
                  if (v === "VND") {
                    setAmount(
                      Number.isFinite(num) && num > 0
                        ? new Intl.NumberFormat("vi-VN", {
                            maximumFractionDigits: 0,
                          }).format(Math.round(num))
                        : ""
                    );
                  } else {
                    setAmount(
                      Number.isFinite(num) && num > 0
                        ? String(Math.round(num * 100) / 100)
                        : ""
                    );
                  }
                }}
              >
                <SelectTrigger className="brutal-input w-full px-3 py-2 h-auto text-sm rounded-none">
                  <SelectValue>
                    {CURRENCIES.find((c) => c.value === currency)?.label ??
                      currency}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="border-2 border-black rounded-none brutal-shadow">
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="font-black uppercase text-xs tracking-wide">
              Danh mục
            </Label>
            <Select value={category} onValueChange={(v) => v && setCategory(v)}>
              <SelectTrigger className="brutal-input w-full px-3 py-2 h-auto text-sm rounded-none">
                <SelectValue placeholder="Chọn danh mục">
                  {CATEGORIES.find((c) => c.value === category)?.label ??
                    "Chọn danh mục"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="border-2 border-black rounded-none brutal-shadow">
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!isCommonFund && (
            <div className="space-y-1.5">
              <Label className="font-black uppercase text-xs tracking-wide">
                Người trả
              </Label>
              <Select value={payerId} onValueChange={(v) => v && setPayerId(v)}>
                <SelectTrigger className="brutal-input w-full px-3 py-2 h-auto text-sm rounded-none">
                  <SelectValue placeholder="Chọn người trả">
                    {members.find((m) => m.user_id === payerId)?.profiles.display_name ?? "Chọn người trả"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="border-2 border-black rounded-none brutal-shadow">
                  {members.map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      {m.profiles.display_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="font-black uppercase text-xs tracking-wide">
              Ghi chú
            </Label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ghi chú..."
              rows={2}
              className="brutal-input w-full px-3 py-2 text-sm resize-none"
            />
          </div>

          {!isCommonFund && (
            <div className="space-y-2">
              <Label className="font-black uppercase text-xs tracking-wide">
                Chia cho
              </Label>
              <div className="grid grid-cols-2 gap-2">
                {members.map((m) => {
                  const checked = selectedMembers.has(m.user_id);
                  return (
                    <label
                      key={m.user_id}
                      className={cn(
                        "flex items-center gap-2 p-2 border-2 border-black cursor-pointer transition-all duration-100 select-none",
                        checked
                          ? "bg-[#A3E635] brutal-shadow-sm"
                          : "bg-gray-50 hover:bg-gray-100"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember(m.user_id)}
                        className="size-4 accent-black"
                      />
                      <span className="text-sm font-bold truncate">
                        {m.profiles.display_name}
                      </span>
                    </label>
                  );
                })}
              </div>
              {errors.split_among && (
                <p className="text-red-500 text-xs font-bold">
                  {errors.split_among}
                </p>
              )}
            </div>
          )}

          {!isCommonFund && splitAmount > 0 && (
            <div className="border-2 border-black bg-yellow-100 p-3 brutal-shadow-sm">
              <p className="text-xs font-black uppercase text-gray-600 mb-1">
                Xem trước
              </p>
              <p className="brutal-heading text-lg">
                {formatVND(splitAmount)}{" "}
                <span className="text-sm font-bold normal-case">
                  mỗi người ({selectedMembers.size} thành viên)
                </span>
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="brutal-btn-orange w-full py-3 text-sm disabled:opacity-50"
          >
            {loading ? "ĐANG THÊM..." : "THÊM CHI PHÍ"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
