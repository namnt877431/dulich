export type TimeStatus = "upcoming" | "active" | "past";

const CATEGORY_COLORS: Record<string, string> = {
  transport: "#60A5FA",
  accommodation: "#FB923C",
  activity: "#A3E635",
  food: "#F472B6",
  other: "#FACC15",
};

const STATUS_COLORS: Record<TimeStatus, string> = {
  upcoming: "#60A5FA",
  active: "#FB923C",
  past: "#9CA3AF",
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? CATEGORY_COLORS.other;
}

export function getStatusColor(status: TimeStatus): string {
  return STATUS_COLORS[status];
}

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

export function getItemTimeStatus(
  dayNumber: number,
  startTime: string | null,
  endTime: string | null,
  tripStartDate: string
): TimeStatus {
  const now = new Date();

  const [sy, sm, sd] = tripStartDate.split("-").map(Number);
  const itemDate = new Date(sy, sm - 1, sd + dayNumber - 1);

  const itemDateStr = toLocalDateStr(itemDate);
  const todayStr = toLocalDateStr(now);

  if (itemDateStr > todayStr) return "upcoming";
  if (itemDateStr < todayStr) return "past";

  if (!startTime && !endTime) return "active";

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (startTime) {
    const [sh, smin] = startTime.split(":").map(Number);
    const startMinutes = sh * 60 + smin;
    if (nowMinutes < startMinutes) return "upcoming";
  }

  if (endTime) {
    const [eh, emin] = endTime.split(":").map(Number);
    const endMinutes = eh * 60 + emin;
    if (nowMinutes > endMinutes) return "past";
  }

  return "active";
}
