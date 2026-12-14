"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
  ChevronDown,
  ChevronUp,
  Trash2,
  CreditCard,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ExpenseWithSplits } from "@/lib/types/database";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";

const CATEGORY_COLORS: Record<string, string> = {
  transport: "bg-[#7DD3FC]/70",
  accommodation: "bg-[#FDBA74]/70",
  food: "bg-[#F9A8D4]/70",
  activity: "bg-[#5EEAD4]/70",
  shopping: "bg-[#FDE68A]/70",
  other: "bg-white/70",
};

const CATEGORY_LABELS: Record<string, string> = {
  transport: "Di chuyển",
  accommodation: "Chỗ ở",
  food: "Ẩm thực",
  activity: "Hoạt động",
  shopping: "Mua sắm",
  other: "Khác",
};

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

interface ExpenseCardProps {
  expense: ExpenseWithSplits;
  onDelete?: (id: string) => void | Promise<void>;
}

export function ExpenseCard({ expense, onDelete }: ExpenseCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const payer = expense.profiles;
  const initials = payer.display_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="brutal-card p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={cn(
                "brutal-badge",
                CATEGORY_COLORS[expense.category] ?? CATEGORY_COLORS.other
              )}
            >
              {CATEGORY_LABELS[expense.category] ?? expense.category}
            </span>
            <span className="text-xs text-gray-500 font-bold">
              {format(new Date(expense.created_at), "dd/MM/yyyy")}
            </span>
          </div>

          <h3 className="brutal-heading text-lg truncate">{expense.title}</h3>

          <p className="brutal-heading text-2xl mt-1">
            {formatVND(expense.amount)}
          </p>

          <div className="flex items-center gap-2 mt-2">
            <Avatar size="sm">
              {payer.avatar_url && <AvatarImage src={payer.avatar_url} />}
              <AvatarFallback className="text-[10px] font-bold border border-white/70">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-bold">
              <CreditCard className="inline size-3.5 mr-1" strokeWidth={2.5} />
              {payer.display_name}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {onDelete && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="brutal-btn bg-red-100 p-2 text-red-600 border rounded-lg"
              aria-label="Xóa chi phí"
            >
              <Trash2 className="size-4" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>

      {onDelete && (
        <ConfirmDeleteDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title="Xóa khoản chi?"
          description={`“${expense.title}” (${formatVND(expense.amount)}) và phần chia sẽ bị xóa.`}
          confirmLabel="Xóa chi phí"
          onConfirm={() => onDelete(expense.id)}
        />
      )}

      {expense.expense_splits.length > 0 && (
        <>
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 mt-3 text-xs font-bold text-gray-600 hover:text-[#0F2A33] transition-colors"
          >
            <Users className="size-3.5" strokeWidth={2.5} />
            {expense.expense_splits.length} chia
            {expanded ? (
              <ChevronUp className="size-3.5" strokeWidth={2.5} />
            ) : (
              <ChevronDown className="size-3.5" strokeWidth={2.5} />
            )}
          </button>

          {expanded && (
            <div className="mt-2 space-y-1.5 border-t border-white/70 pt-2">
              {expense.expense_splits.map((split) => {
                const splitInitials = split.profiles.display_name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase()
                  .slice(0, 2);

                return (
                  <div
                    key={split.id}
                    className={cn(
                      "flex items-center justify-between p-2 border border-white/70 rounded-lg",
                      split.is_settled ? "bg-green-100" : "bg-white/40"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Avatar size="sm">
                        {split.profiles.avatar_url && (
                          <AvatarImage src={split.profiles.avatar_url} />
                        )}
                        <AvatarFallback className="text-[10px] font-bold border border-white/70">
                          {splitInitials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-bold">
                        {split.profiles.display_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">
                        {formatVND(split.amount)}
                      </span>
                      {split.is_settled && (
                        <span className="brutal-badge bg-[#99F6E4]/80 text-[10px]">
                          Đã thanh toán
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
