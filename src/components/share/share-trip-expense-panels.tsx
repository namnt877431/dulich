"use client";

import { useMemo, useState } from "react";
import {
  Check,
  CreditCard,
  DollarSign,
  Users,
} from "lucide-react";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import type {
  ExpenseWithSplits,
  Profile,
  TripMember,
} from "@/lib/types/database";
import { SettlementRow } from "@/components/expenses/settlement-row";
import type { SplitwiseSettlement } from "@/lib/utils/splitwise-settlements";

const CATEGORY_LABELS: Record<string, string> = {
  transport: "Di chuyển",
  accommodation: "Chỗ ở",
  activity: "Hoạt động",
  food: "Ẩm thực",
  shopping: "Mua sắm",
  other: "Khác",
};

function formatVND(amount: number) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

type MemberWithProfile = TripMember & { profiles: Profile };

export function ShareAiTraAiSection({
  members,
  expenses,
  settlements,
}: {
  members: MemberWithProfile[];
  expenses: ExpenseWithSplits[];
  settlements: SplitwiseSettlement[];
}) {
  const [involvedFilterIds, setInvolvedFilterIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    if (involvedFilterIds.length === 0) return settlements;
    const set = new Set(involvedFilterIds);
    return settlements.filter(
      (s) => set.has(s.fromUserId) || set.has(s.toUserId)
    );
  }, [settlements, involvedFilterIds]);

  return (
    <div className="brutal-card p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2 justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <Users className="h-5 w-5 shrink-0" strokeWidth={2.5} />
          <h2 className="brutal-heading text-base">Ai trả ai</h2>
          <span className="text-xs font-bold text-gray-500">(Splitwise)</span>
        </div>
        <MemberMultiFilter
          members={members}
          selectedUserIds={involvedFilterIds}
          onChange={setInvolvedFilterIds}
          label="Lọc người"
        />
      </div>
      <p className="mb-3 text-xs text-[#123640]/75">
        Chỉ tính các khoản chưa trả. Hai người nợ qua lại thì chỉ tính phần chênh lệch.
      </p>
      {settlements.length === 0 ? (
        <div className="border border-dashed border-emerald-300 bg-emerald-50/60 p-5 text-center rounded-xl">
          <Check
            className="mx-auto mb-2 size-8 text-green-700"
            strokeWidth={2.5}
          />
          <p className="brutal-heading text-base text-green-800">
            Không còn khoản cần trả
          </p>
          <p className="mt-1 text-xs font-bold text-green-900/80">
            Mọi người đã cân bằng hoặc đã ghi nhận thanh toán.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-gray-400 p-5 text-center rounded-xl">
          <p className="text-sm font-bold text-gray-600">
            Không có khoản nợ nào khớp bộ lọc.
          </p>
        </div>
      ) : (
        <ul className="-mx-4 divide-y divide-[#123640]/10 sm:-mx-5">
          {filtered.map((s) => (
            <SettlementRow
              key={`${s.fromUserId}-${s.toUserId}`}
              settlement={s}
              expenses={expenses}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

export function ShareChiPhiSection({
  expenses,
  members,
}: {
  expenses: ExpenseWithSplits[];
  members: MemberWithProfile[];
}) {
  const [payerFilterIds, setPayerFilterIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    if (payerFilterIds.length === 0) return expenses;
    const set = new Set(payerFilterIds);
    return expenses.filter((e) => set.has(e.payer_id));
  }, [expenses, payerFilterIds]);

  const totalExpenses = filtered.reduce((sum, e) => sum + e.amount, 0);
  const expensesByCategory: Record<string, number> = {};
  for (const e of filtered) {
    expensesByCategory[e.category] =
      (expensesByCategory[e.category] ?? 0) + e.amount;
  }

  return (
    <div className="brutal-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2 justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <DollarSign className="h-5 w-5 shrink-0" strokeWidth={2.5} />
          <h2 className="brutal-heading text-base">Chi phí</h2>
          <span className="text-xs font-bold text-gray-500">
            ({filtered.length} khoản
            {payerFilterIds.length > 0 && expenses.length !== filtered.length
              ? ` / ${expenses.length}`
              : ""}
            )
          </span>
        </div>
        {members.length > 0 && expenses.length > 0 ? (
          <MemberMultiFilter
            members={members}
            selectedUserIds={payerFilterIds}
            onChange={setPayerFilterIds}
            label="Người trả"
          />
        ) : null}
      </div>
      {expenses.length === 0 ? (
        <div className="border border-dashed border-gray-300 p-6 text-center rounded-xl">
          <CreditCard className="mx-auto mb-2 h-8 w-8 text-gray-300" strokeWidth={2.5} />
          <p className="text-sm font-bold text-gray-400">Chưa có chi phí</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-gray-400 p-5 text-center rounded-xl">
          <p className="text-sm font-bold text-gray-600">
            Không có chi phí nào khớp bộ lọc người trả.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="sun-card flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
            <div>
              <p className="text-xs font-semibold">Tổng chi phí</p>
              <p className="brutal-heading text-3xl !text-white">{formatVND(totalExpenses)}</p>
            </div>
            <div className="ml-auto flex flex-wrap gap-1.5">
              {Object.entries(expensesByCategory).map(([cat, amount]) => (
                <span key={cat} className="brutal-badge bg-white/90 text-[#123640]">
                  {CATEGORY_LABELS[cat] ?? cat}: {formatVND(amount)}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            {filtered.map((expense) => (
              <div
                key={expense.id}
                className="flex items-center gap-3 border border-white/70 bg-white/45 px-3 py-1.5 rounded-lg"
              >
                <span className="min-w-0 flex-1 text-sm font-bold">{expense.title}</span>
                <span className="shrink-0 text-sm font-bold">{formatVND(expense.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
