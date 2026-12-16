"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { settleSplitsAction } from "@/app/actions/expenses";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import { SettlementRow } from "@/components/expenses/settlement-row";
import type {
  ExpenseWithSplits,
  TripMember,
  Profile,
} from "@/lib/types/database";
import type {
  MemberNetBalance,
  SplitwiseSettlement,
} from "@/lib/utils/splitwise-settlements";

/** Ít cặp hơn mức này thì nhìn là thấy, không cần bộ lọc */
const FILTER_FROM = 5;

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

interface BalanceSummaryProps {
  expenses: ExpenseWithSplits[];
  members: (TripMember & { profiles: Profile })[];
  settlements: SplitwiseSettlement[];
  netBalances: MemberNetBalance[];
  currentUserId: string | null;
  canSettle: boolean;
  onSettled?: () => void | Promise<void>;
}

export function BalanceSummary({
  expenses,
  members,
  settlements,
  netBalances,
  currentUserId,
  canSettle,
  onSettled,
}: BalanceSummaryProps) {
  const [filterIds, setFilterIds] = useState<string[]>([]);

  // Khoản của người đang xem lên trước, rồi tới số tiền lớn
  const rows = useMemo(() => {
    const isMine = (s: SplitwiseSettlement) =>
      s.fromUserId === currentUserId || s.toUserId === currentUserId;
    const set = new Set(filterIds);
    return settlements
      .filter((s) => set.size === 0 || set.has(s.fromUserId) || set.has(s.toUserId))
      .sort((a, b) => Number(isMine(b)) - Number(isMine(a)) || b.amount - a.amount);
  }, [settlements, filterIds, currentUserId]);

  async function settle(splitIds: string[]) {
    const { error } = await settleSplitsAction(splitIds);
    if (error) {
      window.alert(error.message);
      return;
    }
    await onSettled?.();
  }

  if (settlements.length === 0) {
    return (
      <div className="brutal-card p-6 text-center">
        <Check className="mx-auto mb-2 size-8 text-[#0F665C]" strokeWidth={2.5} />
        <p className="brutal-heading text-lg">Đã thanh toán hết!</p>
        <p className="mt-1 text-sm text-[#123640]/75">Không còn khoản nợ nào</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {settlements.length >= FILTER_FROM || filterIds.length > 0 ? (
        <MemberMultiFilter
          members={members}
          selectedUserIds={filterIds}
          onChange={setFilterIds}
          label="Lọc người"
        />
      ) : null}

      <div className="brutal-card overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-5 text-center text-sm">Không có khoản nợ nào khớp bộ lọc.</p>
        ) : (
          <ul className="divide-y divide-[#123640]/10">
            {rows.map((s) => (
              <SettlementRow
                key={`${s.fromUserId}-${s.toUserId}`}
                settlement={s}
                expenses={expenses}
                currentUserId={currentUserId}
                onSettle={canSettle ? () => settle(s.splitIds) : undefined}
                onSettleLine={canSettle ? (id) => settle([id]) : undefined}
              />
            ))}
          </ul>
        )}

        <details className="group border-t border-[#123640]/10 bg-white/35">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-semibold [&::-webkit-details-marker]:hidden">
            Tổng kết từng người
            <ChevronDown
              className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
              strokeWidth={2.5}
              aria-hidden
            />
          </summary>
          <div className="px-4 pb-4">
            <ul className="space-y-1.5 text-sm">
              {netBalances.map((row) => (
                <li key={row.userId} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">
                    {row.userId === currentUserId ? "Bạn" : row.profile.display_name}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 tabular-nums",
                      row.balance > 0 ? "text-[#0F665C]" : "text-[#B42318]"
                    )}
                  >
                    {row.balance > 0 ? "nhận lại " : "cần trả "}
                    {formatVND(Math.abs(row.balance))}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-[#123640]/75">
              Hai người nợ qua lại thì chỉ tính phần chênh lệch. Mở từng dòng ở
              trên để đánh dấu đã trả cho từng khoản.
            </p>
          </div>
        </details>
      </div>
    </div>
  );
}
