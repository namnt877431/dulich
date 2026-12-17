"use client";

import { useEffect, useRef } from "react";

export type TripTopic = "trip" | "members" | "itinerary" | "expenses" | "prep";

/**
 * Nghe thay đổi dữ liệu của chuyến đi qua SSE (/api/trips/[id]/events),
 * thay cho Supabase Realtime.
 *
 * onChange(topic) được gọi khi có thay đổi ở các topic quan tâm.
 * Khi mất kết nối rồi nối lại, gọi onChange("*") để tải lại toàn bộ
 * (có thể đã lỡ sự kiện trong lúc mất kết nối).
 */
export function useTripEvents(
  tripId: string,
  topics: readonly TripTopic[],
  onChange: (topic: TripTopic | "*") => void
) {
  const cbRef = useRef(onChange);
  useEffect(() => {
    cbRef.current = onChange;
  });

  const topicKey = [...topics].sort().join(",");

  useEffect(() => {
    if (!tripId || typeof EventSource === "undefined") return;
    const wanted = new Set(topicKey.split(","));
    const es = new EventSource(`/api/trips/${encodeURIComponent(tripId)}/events`);
    let connectedOnce = false;

    es.addEventListener("ready", () => {
      if (connectedOnce) cbRef.current("*");
      connectedOnce = true;
    });
    es.onmessage = (ev) => {
      try {
        const { topic } = JSON.parse(ev.data) as { topic?: TripTopic };
        if (topic && wanted.has(topic)) cbRef.current(topic);
      } catch {
        // bỏ qua gói tin lỗi
      }
    };

    return () => es.close();
  }, [tripId, topicKey]);
}
