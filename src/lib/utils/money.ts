const full = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export function formatVND(amount: number): string {
  return `${full.format(Math.round(amount))} ₫`;
}

/** 4.500.000 thành "4,5 tr", 350.000 thành "350k". */
export function formatShortVND(amount: number): string {
  return Math.abs(amount) >= 999_500
    ? `${short.format(amount / 1_000_000)} tr`
    : `${full.format(amount / 1_000)}k`;
}
