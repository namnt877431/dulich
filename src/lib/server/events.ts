import "server-only";
import { EventEmitter } from "node:events";

/**
 * Báo thay đổi dữ liệu của một chuyến đi tới các trình duyệt đang mở (qua SSE,
 * xem src/app/api/trips/[id]/events/route.ts). Thay cho Supabase Realtime.
 *
 * Phát trong bộ nhớ của tiến trình: đủ vì app chạy 1 container. Nếu sau này chạy
 * nhiều bản, đổi sang LISTEN/NOTIFY của Postgres.
 *
 * Sự kiện chỉ nói "bảng nào đổi", trình duyệt tự tải lại phần đó qua Server Action
 * (đã kiểm tra quyền), nên không lộ dữ liệu qua kênh này.
 */
export type TripTopic = "trip" | "members" | "itinerary" | "expenses" | "prep";

const g = globalThis as unknown as { __dulichTripEvents?: EventEmitter };
const bus = (g.__dulichTripEvents ??= new EventEmitter());
bus.setMaxListeners(0);

export function publishTripChange(tripId: string, topic: TripTopic): void {
  bus.emit(tripId, topic);
}

export function subscribeTrip(
  tripId: string,
  listener: (topic: TripTopic) => void
): () => void {
  bus.on(tripId, listener);
  return () => {
    bus.off(tripId, listener);
  };
}
