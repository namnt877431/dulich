"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  ChoiceChips,
  FieldError,
  fieldClass,
  FormAlert,
  FormField,
  textareaClass,
} from "@/components/ui/form-kit";
import { createExpenseAction } from "@/app/actions/expenses";
import { expenseCategory } from "@/lib/constants/categories";
import { expenseSchema } from "@/lib/validations";
import type { ExpenseMode, Profile, TripMember } from "@/lib/types/database";

const CATEGORIES = ["food", "transport", "accommodation", "activity", "shopping", "other"].map(
  (value) => ({ value, ...expenseCategory(value) })
);
const CURRENCIES = ["VND", "USD", "EUR"];

const groupDigits = (n: number) =>
  new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 }).format(Math.round(n));

function formatMoney(amount: number, currency: string): string {
  return currency === "VND"
    ? `${groupDigits(amount)} ₫`
    : `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(amount)} ${currency}`;
}

/** Ô tiền VND có dấu chấm ngăn hàng nghìn; tiền khác dùng dấu chấm thập phân. */
function parseAmount(value: string, currency: string): number {
  const text = currency === "VND" ? value.replace(/\D/g, "") : value.replace(/,/g, ".").trim();
  return text ? Number(text) : Number.NaN;
}

interface AddExpenseDialogProps {
  tripId: string;
  members: (TripMember & { profiles: Profile })[];
  expenseMode?: ExpenseMode;
  /** Người nhập khoản: mặc định là người trả. */
  currentUserId?: string | null;
  onAdded?: () => void;
  /** Nút mở hộp thoại */
  children: React.ReactElement;
}

export function AddExpenseDialog({ children, ...form }: AddExpenseDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Thêm chi phí</DialogTitle>
        </DialogHeader>
        {/* Nội dung hộp thoại được gỡ khi đóng, nên mỗi lần mở là một biểu mẫu mới */}
        <ExpenseForm {...form} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ExpenseForm({
  tripId,
  members,
  expenseMode = "splitwise",
  currentUserId,
  onAdded,
  onDone,
}: Omit<AddExpenseDialogProps, "children"> & { onDone: () => void }) {
  const isCommonFund = expenseMode === "common_fund";
  const everyone = members.map((m) => m.user_id);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("VND");
  const [category, setCategory] = useState("food");
  const [payerId, setPayerId] = useState(
    currentUserId && everyone.includes(currentUserId) ? currentUserId : (everyone[0] ?? "")
  );
  const [notes, setNotes] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [sharers, setSharers] = useState(() => new Set(everyone));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const value = parseAmount(amount, currency);
  const each = value > 0 && sharers.size > 0 ? value / sharers.size : 0;
  const people = members.map((m) => ({
    value: m.user_id,
    label: m.user_id === currentUserId ? "Bạn" : m.profiles.display_name,
  }));

  function changeCurrency(next: string) {
    setCurrency(next);
    setAmount(
      value > 0 ? (next === "VND" ? groupDigits(value) : String(Math.round(value * 100) / 100)) : ""
    );
  }

  function changeAmount(raw: string) {
    if (currency !== "VND") {
      setAmount(raw.replace(/[^\d.,]/g, ""));
      return;
    }
    const digits = raw.replace(/\D/g, "").slice(0, 15);
    setAmount(digits ? groupDigits(Number(digits)) : "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const splitUserIds = isCommonFund ? everyone : [...sharers];
    const parsed = expenseSchema.safeParse({
      title,
      amount: value,
      currency,
      category,
      notes: notes || undefined,
      split_among: splitUserIds,
    });
    if (!parsed.success) {
      const found: Record<string, string> = {};
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      return;
    }

    setErrors({});
    setSaving(true);
    const { error } = await createExpenseAction(tripId, {
      title: parsed.data.title,
      amount: value,
      currency,
      payerId,
      category: parsed.data.category,
      notes: parsed.data.notes ?? null,
      splitUserIds,
    }).catch(() => ({ error: { message: "Không kết nối được máy chủ. Vui lòng thử lại." } }));
    setSaving(false);
    if (error) {
      setErrors({ form: error.message });
      return;
    }
    onAdded?.();
    onDone();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {isCommonFund ? (
        <p className="rounded-2xl bg-[#D3F3EE] px-4 py-3 text-sm">Khoản này trừ vào quỹ chung.</p>
      ) : null}

      <div>
        <label htmlFor="expense-amount" className="mb-1.5 block text-sm font-semibold">
          Số tiền
        </label>
        <div className="flex gap-2">
          <input
            id="expense-amount"
            inputMode={currency === "VND" ? "numeric" : "decimal"}
            autoComplete="off"
            value={amount}
            onChange={(e) => changeAmount(e.target.value)}
            placeholder="0"
            aria-invalid={errors.amount ? true : undefined}
            className="brutal-input brutal-heading h-16 min-w-0 flex-1 px-4 text-3xl tabular-nums aria-invalid:border-[#B42318]"
          />
          <select
            aria-label="Tiền tệ"
            value={currency}
            onChange={(e) => changeCurrency(e.target.value)}
            className="brutal-input h-16 shrink-0 px-3 text-base font-semibold"
          >
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <FieldError>{errors.amount}</FieldError>
      </div>

      <FormField id="expense-title" label="Chi cho việc gì" error={errors.title}>
        <input
          id="expense-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ăn trưa, taxi, khách sạn..."
          aria-invalid={errors.title ? true : undefined}
          className={fieldClass}
        />
      </FormField>

      <ChoiceChips
        legend="Danh mục"
        name="expense-category"
        options={CATEGORIES}
        selected={(v) => v === category}
        onToggle={setCategory}
      />

      {isCommonFund ? null : (
        <>
          <ChoiceChips
            legend="Người trả"
            name="expense-payer"
            options={people}
            selected={(v) => v === payerId}
            onToggle={setPayerId}
          />
          <div>
            <ChoiceChips
              legend="Chia cho"
              name="expense-sharers"
              type="checkbox"
              options={people}
              selected={(v) => sharers.has(v)}
              onToggle={(id) =>
                setSharers((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(id)) next.add(id);
                  return next;
                })
              }
              action={
                sharers.size < everyone.length ? (
                  <button
                    type="button"
                    onClick={() => setSharers(new Set(everyone))}
                    className="-my-3 min-h-11 px-2 text-sm font-semibold text-[#9E340A] underline underline-offset-2"
                  >
                    Chọn tất cả
                  </button>
                ) : null
              }
            />
            <FieldError>{errors.split_among}</FieldError>
          </div>
        </>
      )}

      {notesOpen ? (
        <FormField id="expense-notes" label="Ghi chú">
          <textarea
            id="expense-notes"
            autoFocus
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            className={textareaClass}
          />
        </FormField>
      ) : (
        <button
          type="button"
          onClick={() => setNotesOpen(true)}
          className="-my-2 flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#9E340A]"
        >
          <Plus className="size-4" strokeWidth={2.5} aria-hidden />
          Thêm ghi chú
        </button>
      )}

      <FormAlert>{errors.form}</FormAlert>

      <DialogActions>
        {!isCommonFund && each > 0 ? (
          <p className="mb-2 text-center text-sm" aria-live="polite">
            Mỗi người <strong className="tabular-nums">{formatMoney(each, currency)}</strong>, chia{" "}
            {sharers.size} người
          </p>
        ) : null}
        <button
          type="submit"
          disabled={saving}
          className="brutal-btn-lime min-h-12 w-full text-base disabled:opacity-60"
        >
          {saving ? "Đang thêm" : "Thêm chi phí"}
        </button>
      </DialogActions>
    </form>
  );
}
