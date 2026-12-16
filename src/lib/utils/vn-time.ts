/**
 * Ngày giờ theo giờ Việt Nam, không phụ thuộc múi giờ của máy chạy (server chạy UTC,
 * trình duyệt ở đâu cũng được). Việt Nam cố định UTC+7, không có giờ mùa hè.
 */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function toVN(at: string | number): string {
  return new Date(new Date(at).getTime() + VN_OFFSET_MS).toISOString();
}

/** yyyy-MM-dd */
export function vnDateKey(at: string | number): string {
  return toVN(at).slice(0, 10);
}

/** Số phút đã qua kể từ 0 giờ */
export function vnMinutes(at: string | number): number {
  const iso = toVN(at);
  return Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
}

/** "2026-12-14" → "14/12/2026" */
export function formatDateKey(key: string): string {
  const [y, m, d] = key.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** Cộng ngày trên chuỗi yyyy-MM-dd */
export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
