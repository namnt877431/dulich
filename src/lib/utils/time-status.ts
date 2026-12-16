import { addDaysToKey, vnDateKey, vnMinutes } from "@/lib/utils/vn-time";

export type TimeStatus = "upcoming" | "active" | "past";

const CATEGORY_COLORS: Record<string, string> = {
  transport: "#38BDF8",
  accommodation: "#FDBA74",
  activity: "#2DD4BF",
  food: "#FDA4AF",
  other: "#FDE68A",
};

const STATUS_COLORS: Record<TimeStatus, string> = {
  upcoming: "#38BDF8",
  active: "#FB923C",
  past: "#9CA3AF",
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS.other;
}

export function getStatusColor(status: TimeStatus): string {
  return STATUS_COLORS[status];
}

const WEEKDAY_NAMES = [
  "Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7",
];

export function getDayDateLabel(dayNumber: number, tripStartDate: string): string {
  const [sy, sm, sd] = tripStartDate.split("-").map(Number);
  const date = new Date(sy, sm - 1, sd + dayNumber - 1);
  const weekday = WEEKDAY_NAMES[date.getDay()];
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${weekday}, ${dd}/${mm}/${yyyy}`;
}

/** Tính theo giờ Việt Nam; truyền `now` để server và trình duyệt ra cùng kết quả. */
export function getItemTimeStatus(
  dayNumber: number,
  startTime: string | null,
  endTime: string | null,
  tripStartDate: string,
  now: number = Date.now()
): TimeStatus {
  const itemDate = addDaysToKey(tripStartDate, dayNumber - 1);
  const today = vnDateKey(now);
  if (itemDate > today) return "upcoming";
  if (itemDate < today) return "past";
  if (!startTime && !endTime) return "active";

  const minutesOf = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };
  const current = vnMinutes(now);
  if (startTime && current < minutesOf(startTime)) return "upcoming";
  if (endTime && current > minutesOf(endTime)) return "past";
  return "active";
}
