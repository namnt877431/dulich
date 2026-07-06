"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import { MemberMultiFilter } from "@/components/expenses/member-multi-filter";
import type {
  ExpenseWithSplits,
  TripMember,
  Profile,
} from "@/lib/types/database";
import {
  computeMemberNetBalances,
  computeSplitwiseSettlements,
  getSettlementBreakdown,
  type SplitwiseSettlement,
} from "@/lib/utils/splitwise-settlements";

function formatVND(amount: number): string {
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

interface BalanceSummaryProps {
  expenses: ExpenseWithSplits[];
  members: (TripMember & { profiles: Profile })[];
  onSettled?: () => void;
  /** Khi true, ẩn tiêu đề "THANH TOÁN" trên mobile (đã gộp chung một hàng với "CHI PHÍ" ở trang cha). */
  hideMobileSectionTitle?: boolean;
}

export function BalanceSummary({
  expenses,
  members,
  onSettled,
  hideMobileSectionTitle = false,
}: BalanceSummaryProps) {
  const settlements = useMemo(
    () => computeSplitwiseSettlements(expenses, members),
    [expenses, members]
  );

  const [involvedFilterIds, setInvolvedFilterIds] = useState<string[]>([]);

  const filteredSettlements = useMemo(() => {
    if (involvedFilterIds.length === 0) return settlements;
    const set = new Set(involvedFilterIds);
    return settlements.filter(
      (s) => set.has(s.fromUserId) || set.has(s.toUserId)
    );
  }, [settlements, involvedFilterIds]);

  const netRows = useMemo(
    () => computeMemberNetBalances(expenses, members),
    [expenses, members]
  );

  async function handleSettle(
    settlement: (typeof settlements)[number]
  ) {
    const supabase = createClient();

    for (const splitId of settlement.splitIds) {
      await supabase
        .from("expense_splits")
        .update({ is_settled: true })
        .eq("id", splitId);
    }

    onSettled?.();
  }

  async function handleSettleLine(splitId: string) {
    const supabase = createClient();
    await supabase
      .from("expense_splits")
      .update({ is_settled: true })
      .eq("id", splitId);
    onSettled?.();
  }

  if (settlements.length === 0) {
    return (
      <div className="brutal-card p-6 text-center">
        <Check className="size-8 mx-auto mb-2 text-green-600" strokeWidth={2.5} />
        <p className="brutal-heading text-lg">ĐÃ THANH TOÁN HẾT!</p>
        <p className="text-sm text-gray-500 mt-1 font-bold">
          Không còn khoản nợ nào
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex flex-wrap items-center gap-2",
          hideMobileSectionTitle
            ? "max-sm:flex-col max-sm:items-stretch sm:flex-row sm:justify-between"
            : "justify-between"
        )}
      >
        <h2
          className={cn(
            "brutal-heading text-xl shrink-0",
            hideMobileSectionTitle && "hidden sm:block"
          )}
        >
          THANH TOÁN
        </h2>
        <MemberMultiFilter
          members={members}
          selectedUserIds={involvedFilterIds}
          onChange={setInvolvedFilterIds}
          label="Lọc người"
        />
      </div>

      <details className="brutal-card border-2 border-black bg-amber-50/80 p-3 open:pb-3">
        <summary className="cursor-pointer list-none font-black uppercase text-[10px] tracking-wide text-gray-800 sm:text-xs [&::-webkit-details-marker]:hidden">
          <span className="underline decoration-2 underline-offset-2">
            Số dư ròng từng người (trước khi gom)
          </span>
        </summary>
        <ul className="mt-3 space-y-1.5 border-t-2 border-black/10 pt-3">
          {netRows.map((row) => (
            <li
              key={row.userId}
              className="flex items-center justify-between gap-2 text-xs font-bold sm:text-sm"
            >
              <span className="min-w-0 truncate">{row.profile.display_name}</span>
              <span
                className={cn(
                  "shrink-0 font-black",
                  row.balance > 0 ? "text-green-800" : "text-red-600"
                )}
              >
                {row.balance > 0 ? "Được + " : "Cần trả "}
                {formatVND(Math.abs(row.balance))}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] font-bold leading-snug text-gray-700 sm:text-xs">
          Phần dưới cộng từng bill đúng người chi, rồi <strong>bù trừ hai chiều từng cặp</strong> (vd.
          Nam→Hisam và Hisam→Nam chỉ còn một dòng bằng phần chênh). Mở <strong>Chi tiết từng bill</strong> để
          <strong> thanh toán riêng từng khoản</strong> — bill đã trả bị gạch ngang, tổng còn lại tự trừ; nút
          <strong> TRẢ HẾT</strong> đánh dấu xong toàn bộ giữa hai người.
        </p>
      </details>

      {filteredSettlements.length === 0 ? (
        <div className="brutal-card border-2 border-dashed border-gray-400 p-5 text-center">
          <p className="text-sm font-bold text-gray-600">
            Không có khoản nợ nào khớp bộ lọc.
          </p>
          <p className="mt-1 text-xs font-bold text-gray-500">
            Chọn “Bỏ lọc (tất cả)” hoặc thêm người để xem thêm cặp nợ.
          </p>
        </div>
      ) : null}

      {filteredSettlements.map((settlement, idx) => (
        <SettlementRow
          key={`${settlement.from.id}-${settlement.to.id}-${idx}`}
          settlement={settlement}
          expenses={expenses}
          onSettle={() => handleSettle(settlement)}
          onSettleLine={handleSettleLine}
        />
      ))}
    </div>
  );
}

function SettlementRow({
  settlement,
  expenses,
  onSettle,
  onSettleLine,
}: {
  settlement: SplitwiseSettlement;
  expenses: ExpenseWithSplits[];
  onSettle: () => void;
  onSettleLine: (splitId: string) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const lines = useMemo(
    () => getSettlementBreakdown(settlement, expenses),
    [settlement, expenses]
  );

  // Đã trả (ròng theo chiều from→to): dùng để hiện "−... đã trả" cạnh tổng còn lại.
  const deducted = useMemo(
    () =>
      lines.reduce(
        (sum, l) =>
          l.isSettled ? sum + (l.isForward ? l.amount : -l.amount) : sum,
        0
      ),
    [lines]
  );

  async function settleLine(splitId: string) {
    setPendingIds((prev) => new Set(prev).add(splitId));
    try {
      await onSettleLine(splitId);
    } finally {
      setPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(splitId);
        return next;
      });
    }
  }

  const isPositive = settlement.amount > 0;

  return (
    <div
      className={cn(
        "brutal-card p-3 sm:p-4",
        isPositive ? "border-l-[6px] border-l-red-500" : ""
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 w-full items-center gap-1.5 sm:flex-1 sm:gap-2">
          <Avatar size="sm" className="shrink-0">
            {settlement.from.avatar_url && (
              <AvatarImage src={settlement.from.avatar_url} />
            )}
            <AvatarFallback className="text-[10px] font-black border-2 border-black bg-red-100">
              {getInitials(settlement.from.display_name)}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1 truncate font-black text-xs sm:text-sm">
            {settlement.from.display_name}
          </span>

          <ArrowRight
            className="size-4 shrink-0 text-gray-600 sm:size-5"
            strokeWidth={2.5}
          />

          <Avatar size="sm" className="shrink-0">
            {settlement.to.avatar_url && (
              <AvatarImage src={settlement.to.avatar_url} />
            )}
            <AvatarFallback className="text-[10px] font-black border-2 border-black bg-green-100">
              {getInitials(settlement.to.display_name)}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1 truncate font-black text-xs sm:text-sm">
            {settlement.to.display_name}
          </span>
        </div>

        <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
          <div className="flex flex-col items-end leading-none">
            <span className="brutal-heading text-base text-red-600 sm:text-lg">
              {formatVND(settlement.amount)}
            </span>
            {deducted > 0.5 && (
              <span className="mt-0.5 text-[10px] font-black uppercase tracking-wide text-green-700">
                −{formatVND(deducted)} đã trả
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onSettle}
            className="brutal-btn shrink-0 bg-green-300 px-2.5 py-1.5 text-xs border-2 sm:px-3"
          >
            <Check className="size-3.5 inline mr-1" strokeWidth={2.5} />
            TRẢ HẾT
          </button>
        </div>
      </div>

      {lines.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="mt-3 flex w-full items-center justify-center gap-1 border-2 border-black bg-gray-100 py-1.5 text-[10px] font-black uppercase tracking-wide text-gray-800 hover:bg-white sm:text-xs"
          >
            {open ? (
              <ChevronUp className="size-3.5" strokeWidth={2.5} />
            ) : (
              <ChevronDown className="size-3.5" strokeWidth={2.5} />
            )}
            Chi tiết từng bill
          </button>
          {open ? (
            <ul className="mt-2 space-y-1.5 border-t-2 border-black/10 pt-2">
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
                    <span className="mt-0.5 block text-[10px] font-black uppercase text-gray-500">
                      {line.isForward
                        ? `${settlement.from.display_name} → ${settlement.to.display_name}`
                        : `${settlement.to.display_name} → ${settlement.from.display_name} (bù trừ)`}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "shrink-0 font-black tabular-nums",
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
                    <span className="inline-flex shrink-0 items-center gap-1 border-2 border-green-700 bg-green-100 px-2 py-1 text-[10px] font-black uppercase text-green-800">
                      <Check className="size-3" strokeWidth={3} />
                      Đã trả
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void settleLine(line.splitId)}
                      disabled={pendingIds.has(line.splitId)}
                      className="brutal-btn shrink-0 border-2 bg-green-300 px-2 py-1 text-[10px] font-black uppercase disabled:opacity-50"
                    >
                      <Check className="mr-1 inline size-3" strokeWidth={3} />
                      {pendingIds.has(line.splitId) ? "…" : "Thanh toán"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
