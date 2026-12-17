"use client";

import { useMemo } from "react";
import { ExpenseCard } from "@/components/expenses/expense-card";
import type { ExpenseWithSplits } from "@/lib/types/database";
import { useTrip } from "@/components/trips/trip-data";
import { getDayDateLabel } from "@/lib/utils/time-status";
import { addDaysToKey, vnDateKey } from "@/lib/utils/vn-time";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

function dayLabel(key: string, today: string): string {
  if (key === today) return "Hôm nay";
  if (key === addDaysToKey(today, -1)) return "Hôm qua";
  return getDayDateLabel(1, key);
}

/** Danh sách khoản chi gom theo ngày nhập, giữ nguyên thứ tự nhận vào. */
export function ExpenseList({
  expenses,
  currentUserId,
  isOwner,
  onDelete,
}: {
  expenses: ExpenseWithSplits[];
  currentUserId: string | null;
  isOwner: boolean;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const { now, trip } = useTrip();
  const today = vnDateKey(now);

  const days = useMemo(() => {
    const map = new Map<string, ExpenseWithSplits[]>();
    for (const e of expenses) {
      const key = vnDateKey(e.created_at);
      const list = map.get(key);
      if (list) list.push(e);
      else map.set(key, [e]);
    }
    return [...map.entries()];
  }, [expenses]);

  return (
    <div className="brutal-card overflow-hidden">
      {days.map(([key, items]) => (
        <section key={key}>
          <h3 className="flex items-baseline justify-between gap-3 bg-white/35 px-4 py-1.5 text-xs font-semibold">
            <span>{dayLabel(key, today)}</span>
            <span className="tabular-nums">
              {formatVND(items.reduce((sum, e) => sum + e.amount, 0))}
            </span>
          </h3>
          <ul className="divide-y divide-[#123640]/10">
            {items.map((expense) => (
              <ExpenseCard
                key={expense.id}
                expense={expense}
                currentUserId={currentUserId}
                fromFund={trip.expense_mode === "common_fund"}
                onDelete={
                  isOwner || expense.payer_id === currentUserId ? onDelete : undefined
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
