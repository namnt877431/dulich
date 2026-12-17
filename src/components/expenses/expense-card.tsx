"use client";

import { useState } from "react";
import { Check, ChevronDown, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { expenseCategory } from "@/lib/constants/categories";
import type { ExpenseWithSplits } from "@/lib/types/database";
import { formatShortVND } from "@/lib/utils/money";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

interface ExpenseCardProps {
  expense: ExpenseWithSplits;
  currentUserId: string | null;
  /** Chi từ quỹ chung: không ai nợ ai */
  fromFund?: boolean;
  /** Bỏ trống nếu người xem không được xóa khoản này */
  onDelete?: (id: string) => void | Promise<void>;
}

/** Một dòng khoản chi; chạm để mở phần chia và nút xóa. */
export function ExpenseCard({ expense, currentUserId, fromFund = false, onDelete }: ExpenseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const category = expenseCategory(expense.category);
  const Icon = category.icon;
  const splits = expense.expense_splits;
  // Phần của chính người trả không phải là nợ
  const debts = splits.filter((s) => s.user_id !== expense.payer_id);
  const allPaid = !fromFund && debts.length > 0 && debts.every((s) => s.is_settled);
  const nameOf = (userId: string, name: string) =>
    userId === currentUserId ? "Bạn" : name;
  const payer = nameOf(expense.payer_id, expense.profiles.display_name);

  return (
    <li>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-white/30"
      >
        <span
          title={category.label}
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full",
            category.bg
          )}
        >
          <Icon className="size-[1.1rem]" strokeWidth={2} aria-hidden />
          <span className="sr-only">{category.label}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{expense.title}</span>
          <span className="block truncate text-xs text-[#123640]/75">
            {fromFund
              ? `${payer} chi${splits.length > 0 ? `, ${formatShortVND(Math.round(expense.amount / splits.length / 1000) * 1000)}/người` : ""}`
              : `${payer} trả${splits.length > 0 ? `, chia ${splits.length}` : ""}`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="brutal-heading block tabular-nums">
            {formatVND(expense.amount)}
          </span>
          {allPaid ? (
            <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[#0F665C]">
              <Check className="size-3" strokeWidth={3} aria-hidden />
              Đã trả đủ
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-[#123640]/60 transition-transform motion-reduce:transition-none",
            expanded && "rotate-180"
          )}
          strokeWidth={2.5}
          aria-hidden
        />
      </button>

      {expanded ? (
        <div className="pb-4 pl-[4.25rem] pr-4 text-sm">
          {expense.notes ? (
            <p className="mb-2 break-words text-[#123640]/80">{expense.notes}</p>
          ) : null}
          <ul className="space-y-1.5">
            {splits.map((split) => (
              <li key={split.id} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">
                  {nameOf(split.user_id, split.profiles.display_name)}
                  {fromFund ? null : split.user_id === expense.payer_id ? (
                    <span className="text-[#123640]/70"> (người trả)</span>
                  ) : split.is_settled ? (
                    <span className="text-[#0F665C]"> đã trả</span>
                  ) : null}
                </span>
                <span className="shrink-0 tabular-nums">{formatVND(split.amount)}</span>
              </li>
            ))}
          </ul>
          {onDelete ? (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="brutal-btn mt-3 min-h-11 gap-1.5 px-4 text-sm !text-[#B42318]"
            >
              <Trash2 className="size-3.5" strokeWidth={2} aria-hidden />
              Xóa chi phí
            </button>
          ) : null}
        </div>
      ) : null}

      {onDelete ? (
        <ConfirmDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="Xóa khoản chi?"
          description={`“${expense.title}” (${formatVND(expense.amount)}) và phần chia sẽ bị xóa.`}
          confirmLabel="Xóa chi phí"
          onConfirm={() => onDelete(expense.id)}
        />
      ) : null}
    </li>
  );
}
