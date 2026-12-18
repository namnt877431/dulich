/** Các loại thông báo, mỗi người tắt được từng loại. Dùng chung cho máy chủ và giao diện. */
export const NOTIFY_KINDS = [
  { id: "prep", label: "Lưu ý và đồ cần mang mới", hint: "Khi có người thêm" },
  { id: "trip", label: "Nhắc trước chuyến đi", hint: "Tối hôm trước và 3 ngày trước: lịch còn trống, đồ chưa xếp" },
  { id: "money", label: "Tổng kết tiền sau chuyến", hint: "Sáng hôm sau ngày về, nếu còn khoản chưa trả" },
  { id: "paid", label: "Trả tiền", hint: "Khi có người trả bạn, hoặc xác nhận đã nhận tiền của bạn" },
] as const;

export type NotifyKind = (typeof NOTIFY_KINDS)[number]["id"];

export function isNotifyKind(value: unknown): value is NotifyKind {
  return NOTIFY_KINDS.some((k) => k.id === value);
}
