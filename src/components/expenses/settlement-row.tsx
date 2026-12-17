"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { ExpenseWithSplits, Profile } from "@/lib/types/database";
import {
  getSettlementBreakdown,
  type SplitwiseSettlement,
} from "@/lib/utils/splitwise-settlements";

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

function PersonAvatar({ profile, className }: { profile: Profile; className?: string }) {
  const initials = profile.display_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
  return (
    <Avatar className={cn("shrink-0 ring-2 ring-white", className)}>
      {profile.avatar_url ? <AvatarImage src={profile.avatar_url} /> : null}
      <AvatarFallback className="bg-[#FFE3CB] text-[11px] font-semibold text-[#123640]">
        {initials}
      </AvatarFallback>
    </Avatar>
  );
}

/**
 * Một cặp "ai trả ai". Không truyền onSettle/onSettleLine thì chỉ để xem
 * (trang chia sẻ, hoặc thành viên chỉ có quyền xem).
 */
export function SettlementRow({
  settlement,
  expenses,
  currentUserId = null,
  onSettle,
  onSettleLine,
}: {
  settlement: SplitwiseSettlement;
  expenses: ExpenseWithSplits[];
  currentUserId?: string | null;
  onSettle?: () => void | Promise<void>;
  onSettleLine?: (splitId: string) => void | Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [settling, setSettling] = useState(false);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());

  const lines = useMemo(
    () => getSettlementBreakdown(settlement, expenses),
    [settlement, expenses]
  );
  // Đã trả, tính ròng theo chiều from → to
  const paid = lines.reduce(
    (sum, l) => (l.isSettled ? sum + (l.isForward ? l.amount : -l.amount) : sum),
    0
  );

  // "Trả hết" không hoàn tác được nên phải bấm lần hai; tự hủy sau 4 giây
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  async function settleAll() {
    if (!onSettle) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    setSettling(true);
    try {
      await onSettle();
    } finally {
      setSettling(false);
    }
  }

  async function settleLine(splitId: string) {
    if (!onSettleLine) return;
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

  const iOwe = settlement.fromUserId === currentUserId;
  const owedToMe = settlement.toUserId === currentUserId;

  return (
    <li>
      <div className="flex items-center gap-3 px-4 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left"
        >
          <span className="flex shrink-0" aria-hidden>
            <PersonAvatar profile={settlement.from} />
            <PersonAvatar profile={settlement.to} className="-ml-1.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 break-words text-sm leading-snug">
              <strong className="font-semibold">
                {iOwe ? "Bạn" : settlement.from.display_name}
              </strong>{" "}
              trả{" "}
              <strong className="font-semibold">
                {owedToMe ? "bạn" : settlement.to.display_name}
              </strong>
            </span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#123640]/75">
              {lines.length} khoản
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform motion-reduce:transition-none",
                  open && "rotate-180"
                )}
                strokeWidth={2.5}
                aria-hidden
              />
            </span>
          </span>
        </button>

        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span
            className={cn(
              "brutal-heading tabular-nums",
              iOwe && "!text-[#B42318]",
              owedToMe && "!text-[#0F665C]"
            )}
          >
            {formatVND(settlement.amount)}
          </span>
          {paid > 0.5 ? (
            <span className="-mt-1 text-xs text-[#0F665C]">đã trả {formatVND(paid)}</span>
          ) : null}
          {onSettle ? (
            <button
              type="button"
              onClick={() => void settleAll()}
              disabled={settling}
              className={cn(
                "min-h-10 gap-1 px-3.5 text-sm",
                confirming ? "brutal-btn-lime" : "brutal-btn"
              )}
            >
              <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
              {settling ? "Đang lưu" : confirming ? "Bấm lần nữa" : "Trả hết"}
            </button>
          ) : null}
        </div>
      </div>

      {open ? (
        <ul className="space-y-2 px-4 pb-4 sm:pl-[5.4rem] text-sm">
          {lines.map((line) => (
            <li key={line.splitId} className="flex items-center justify-between gap-3">
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block break-words",
                    line.isSettled && "text-[#123640]/70 line-through"
                  )}
                >
                  {line.title}
                </span>
                {line.isForward ? null : (
                  <span className="block text-xs text-[#123640]/75">
                    Trừ bớt, vì {iOwe ? "bạn" : settlement.from.display_name} đã trả khoản này
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "shrink-0 tabular-nums",
                  line.isSettled && "text-[#123640]/70 line-through"
                )}
              >
                {line.isForward ? "" : "−"}
                {formatVND(line.amount)}
              </span>
              {line.isSettled ? (
                <span className="shrink-0 text-xs font-medium text-[#0F665C]">Đã trả</span>
              ) : onSettleLine ? (
                <button
                  type="button"
                  onClick={() => void settleLine(line.splitId)}
                  disabled={pendingIds.has(line.splitId)}
                  aria-label={`Đánh dấu đã trả: ${line.title}`}
                  className="brutal-btn min-h-10 shrink-0 px-4 text-sm"
                >
                  {pendingIds.has(line.splitId) ? "Đang lưu" : "Trả"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
