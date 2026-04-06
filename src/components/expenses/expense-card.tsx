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
  transport: "bg-[#60A5FA]",
  accommodation: "bg-[#FB923C]",
  food: "bg-[#F472B6]",
  activity: "bg-[#A3E635]",
  shopping: "bg-[#FACC15]",
  other: "bg-gray-300",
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
              {expense.category}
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
              <AvatarFallback className="text-[10px] font-black border-2 border-black">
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
              className="brutal-btn bg-red-100 p-2 text-red-600 border-2"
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
            className="flex items-center gap-1 mt-3 text-xs font-black uppercase tracking-wide text-gray-600 hover:text-black transition-colors"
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
            <div className="mt-2 space-y-1.5 border-t-2 border-black pt-2">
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
                      "flex items-center justify-between p-2 border-2 border-black",
                      split.is_settled ? "bg-green-100" : "bg-gray-50"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <Avatar size="sm">
                        {split.profiles.avatar_url && (
                          <AvatarImage src={split.profiles.avatar_url} />
                        )}
                        <AvatarFallback className="text-[10px] font-black border border-black">
                          {splitInitials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-bold">
                        {split.profiles.display_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm">
                        {formatVND(split.amount)}
                      </span>
                      {split.is_settled && (
                        <span className="brutal-badge bg-green-300 text-[10px]">
                          ĐÃ THANH TOÁN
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
