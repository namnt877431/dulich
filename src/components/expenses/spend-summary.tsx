import { TriangleAlert } from "lucide-react";
import { expenseCategory } from "@/lib/constants/categories";
import { COMMON_FUND_LOW_THRESHOLD_VND } from "@/lib/constants/trip-fund";
import type { ExpenseWithSplits } from "@/lib/types/database";
import { formatShortVND, formatVND } from "@/lib/utils/money";

/**
 * Chi phí gói trong ba dòng: tổng và phần của mình, thanh tỉ lệ, số tiền từng danh mục.
 * Đặt trong thẻ nền cam (`sun-card`); chỉ dùng <span> nên nằm trong link được.
 */
export function SpendSummary({
  label,
  expenses,
  balance,
  fund = 0,
}: {
  label: string;
  expenses: ExpenseWithSplits[];
  /** Dương: được nhận lại. Âm: cần trả. 0: không hiện. */
  balance: number;
  /** Tiền đã góp vào quỹ chung. Lớn hơn 0 thì số chính là phần quỹ còn lại. */
  fund?: number;
}) {
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  const sums = new Map<string, number>();
  for (const e of expenses) sums.set(e.category, (sums.get(e.category) ?? 0) + e.amount);
  const byCategory = [...sums].sort((a, b) => b[1] - a[1]);

  const left = fund - total;

  if (byCategory.length === 0 && fund <= 0) {
    return (
      <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
        <span className="text-sm">{label}</span>
        <span className="text-lg font-semibold tabular-nums [font-family:var(--font-display)]">
          {formatVND(0)}
        </span>
      </span>
    );
  }

  return (
    <span className="block min-w-0 flex-1">
      <span className="flex items-end justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-sm">
            {fund <= 0 ? label : left < 0 ? "Quỹ đang thiếu" : "Quỹ còn lại"}
          </span>
          <span className="block whitespace-nowrap text-2xl font-semibold leading-tight tabular-nums [font-family:var(--font-display)]">
            {formatVND(fund > 0 ? Math.abs(left) : total)}
          </span>
        </span>
        {fund > 0 ? (
          <span className="shrink-0 text-right">
            <span className="block text-sm">Đã chi</span>
            <span className="block whitespace-nowrap font-semibold leading-tight tabular-nums">
              {formatShortVND(total)} / {formatShortVND(fund)}
            </span>
          </span>
        ) : Math.abs(balance) > 0.5 ? (
          <span className="shrink-0 text-right">
            <span className="block text-sm">{balance > 0 ? "Bạn nhận lại" : "Bạn cần trả"}</span>
            <span className="block whitespace-nowrap font-semibold leading-tight tabular-nums">
              {formatVND(Math.abs(balance))}
            </span>
          </span>
        ) : null}
      </span>
      <span className="mt-2.5 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {byCategory.map(([cat, sum]) => (
          <span
            key={cat}
            style={{ flexGrow: sum, background: expenseCategory(cat).color }}
            className="basis-0"
          />
        ))}
        {left > 0 ? <span style={{ flexGrow: left }} className="basis-0 bg-white/30" /> : null}
      </span>
      {fund > 0 && left < COMMON_FUND_LOW_THRESHOLD_VND ? (
        <span className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
          <TriangleAlert className="size-4 shrink-0" strokeWidth={2} aria-hidden />
          {left < 0 ? "Đã chi quá quỹ, cần góp thêm" : "Quỹ sắp hết, nên góp thêm"}
        </span>
      ) : null}
      <span className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
        {byCategory.map(([cat, sum]) => (
          <span key={cat} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="size-2 rounded-full"
              style={{ background: expenseCategory(cat).color }}
              aria-hidden
            />
            {expenseCategory(cat).label}{" "}
            <span className="font-semibold tabular-nums">{formatShortVND(sum)}</span>
          </span>
        ))}
      </span>
    </span>
  );
}
