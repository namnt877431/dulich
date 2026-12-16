import { differenceInCalendarDays, parseISO } from "date-fns";
import { vnDateKey } from "@/lib/utils/vn-time";

export type TripPhase = {
  phase: "upcoming" | "active" | "past";
  /** upcoming: số ngày còn lại · active: đang ở ngày thứ mấy · past: đã về bao nhiêu ngày */
  days: number;
  /** Tổng số ngày của chuyến */
  length: number;
  label: string;
};

export function tripPhase(start: string, end: string, now: number = Date.now()): TripPhase {
  const today = parseISO(vnDateKey(now));
  const s = parseISO(start);
  const e = parseISO(end);
  const length = differenceInCalendarDays(e, s) + 1;
  const until = differenceInCalendarDays(s, today);
  if (until > 0) return { phase: "upcoming", days: until, length, label: until === 1 ? "Mai đi" : `Còn ${until} ngày` };
  const after = differenceInCalendarDays(today, e);
  if (after > 0) return { phase: "past", days: after, length, label: "Đã về" };
  return { phase: "active", days: -until + 1, length, label: `Đang đi, ngày ${-until + 1}/${length}` };
}
