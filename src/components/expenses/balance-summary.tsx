"use client";

import { useMemo } from "react";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/client";
import type {
  ExpenseWithSplits,
  TripMember,
  Profile,
} from "@/lib/types/database";
import {
  computeMemberNetBalances,
  computeSplitwiseSettlements,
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
      <h2
        className={cn(
          "brutal-heading text-xl",
          hideMobileSectionTitle && "hidden sm:block"
        )}
      >
        THANH TOÁN
      </h2>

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
          Nam→Hisam và Hisam→Nam chỉ còn một dòng bằng phần chênh). Nút thanh toán đánh dấu xong
          mọi phần chưa settle giữa hai người đó.
        </p>
      </details>

      {settlements.map((settlement, idx) => {
        const isPositive = settlement.amount > 0;
        return (
          <div
            key={`${settlement.from.id}-${settlement.to.id}-${idx}`}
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
                <span className="brutal-heading text-base text-red-600 sm:text-lg">
                  {formatVND(settlement.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => handleSettle(settlement)}
                  className="brutal-btn shrink-0 bg-green-300 px-2.5 py-1.5 text-xs border-2 sm:px-3"
                >
                  <Check className="size-3.5 inline mr-1" strokeWidth={2.5} />
                  THANH TOÁN
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
