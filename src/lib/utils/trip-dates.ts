import { addDaysToKey } from "@/lib/utils/vn-time";

export const MAX_TRIP_DAYS = 180;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const dayIndex = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000;

/** Số ngày từ `from` tới `to` (yyyy-MM-dd), âm nếu `to` sớm hơn */
export function daysBetween(from: string, to: string): number {
  return dayIndex(to) - dayIndex(from);
}

/** Lỗi của khoảng ngày, hoặc null nếu hợp lệ. Dùng chung cho form và server. */
export function tripDatesError(start: string, end: string): string | null {
  // Cộng 0 ngày để bắt ngày không có thật, ví dụ 2026-02-31
  const real = (d: string) => DATE_RE.test(d) && addDaysToKey(d, 0) === d;
  if (!real(start) || !real(end)) return "Ngày không hợp lệ";
  const length = daysBetween(start, end) + 1;
  if (length < 1) return "Ngày về phải từ ngày đi trở đi";
  if (length > MAX_TRIP_DAYS) return `Chuyến đi dài tối đa ${MAX_TRIP_DAYS} ngày`;
  return null;
}
