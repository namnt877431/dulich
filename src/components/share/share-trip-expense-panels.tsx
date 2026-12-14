"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  DollarSign,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import type {
  ExpenseWithSplits,
  Profile,
  TripMember,
} from "@/lib/types/database";
import {
  getSettlementBreakdown,
  type SplitwiseSettlement,
} from "@/lib/utils/splitwise-settlements";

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

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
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
      <p className="mb-3 text-xs font-bold text-gray-600">
        Tính từ từng bill rồi <strong>bù trừ hai chiều trong từng cặp người</strong>; chỉ phần chia{" "}
        <strong>chưa</strong> đánh dấu đã thanh toán. Không gộp nợ sang người thứ ba — chỉ trừ
        nợ Nam↔Hisam với nhau, v.v.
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
        <div className="space-y-2">
          {filtered.map((s, idx) => (
            <ShareSettlementRow
              key={`${s.from.id}-${s.to.id}-${idx}`}
              settlement={s}
              expenses={expenses}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ShareSettlementRow({
  settlement,
  expenses,
}: {
  settlement: SplitwiseSettlement;
  expenses: ExpenseWithSplits[];
}) {
  const [open, setOpen] = useState(false);
  const lines = useMemo(
    () => getSettlementBreakdown(settlement, expenses),
    [settlement, expenses]
  );

  return (
    <div className="border-l-[6px] border-l-red-500 brutal-card p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 w-full items-center gap-1.5 sm:flex-1 sm:gap-2">
          <span className="flex size-6 shrink-0 items-center justify-center border border-white/70 bg-red-100 text-[10px] font-bold rounded-full">
            {getInitials(settlement.from.display_name)}
          </span>
          <span className="min-w-0 flex-1 truncate font-bold text-xs sm:text-sm">
            {settlement.from.display_name}
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-gray-600 sm:size-5"
            strokeWidth={2.5}
          />
          <span className="flex size-6 shrink-0 items-center justify-center border border-white/70 bg-green-100 text-[10px] font-bold rounded-full">
            {getInitials(settlement.to.display_name)}
          </span>
          <span className="min-w-0 flex-1 truncate font-bold text-xs sm:text-sm">
            {settlement.to.display_name}
          </span>
        </div>
        <div className="flex w-full justify-end sm:w-auto sm:shrink-0">
          <span className="brutal-heading text-base text-red-600 sm:text-lg">
            {formatVND(settlement.amount)}
          </span>
        </div>
      </div>
      {lines.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="mt-3 flex w-full items-center justify-center gap-1 border border-white/70 bg-gray-100 py-1.5 text-[10px] font-bold text-gray-800 hover:bg-white/70 sm:text-xs rounded-lg"
          >
            {open ? (
              <ChevronUp className="size-3.5" strokeWidth={2.5} />
            ) : (
              <ChevronDown className="size-3.5" strokeWidth={2.5} />
            )}
            Chi tiết từng bill
          </button>
          {open ? (
            <ul className="mt-2 space-y-1.5 border-t border-white/70/10 pt-2">
              {lines.map((line) => (
                <li
                  key={line.splitId}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-2 text-xs font-bold sm:text-sm",
                    line.isSettled && "opacity-60"
                  )}
                >
                  <span className="min-w-0 flex-1 text-gray-800">
                    <span className={cn(line.isSettled && "line-through")}>
                      {line.title}
                    </span>
                    <span className="mt-0.5 block text-[10px] font-bold text-gray-500">
                      {line.isForward
                        ? `${settlement.from.display_name} → ${settlement.to.display_name}`
                        : `${settlement.to.display_name} → ${settlement.from.display_name} (bù trừ)`}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-bold tabular-nums",
                      line.isSettled
                        ? "text-gray-500 line-through"
                        : line.isForward
                          ? "text-red-600"
                          : "text-green-800"
                    )}
                  >
                    {line.isForward ? "" : "−"}
                    {formatVND(line.amount)}
                  </span>
                  {line.isSettled ? (
                    <span className="shrink-0 border border-emerald-200 bg-emerald-50/80 px-1.5 py-0.5 text-[10px] font-bold text-green-800 rounded-lg">
                      Đã trả
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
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
          <div className="flex items-center gap-4 border border-white/70 bg-[#5EEAD4]/70 p-3 rounded-lg">
            <div>
              <p className="text-[10px] font-bold text-[#0F2A33]/60">Tổng chi phí</p>
              <p className="brutal-heading text-2xl">{formatVND(totalExpenses)}</p>
            </div>
            <div className="ml-auto flex flex-wrap gap-1.5">
              {Object.entries(expensesByCategory).map(([cat, amount]) => (
                <span key={cat} className="brutal-badge bg-white/70 py-0 text-[9px]">
                  {CATEGORY_LABELS[cat] ?? cat}: {formatVND(amount)}
                </span>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            {filtered.map((expense) => (
              <div
                key={expense.id}
                className="flex items-center gap-3 border border-gray-200 bg-white/40 px-3 py-1.5 rounded-lg"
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
