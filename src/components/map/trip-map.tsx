"use client";

import dynamic from "next/dynamic";
import type { RouteLeg } from "@/lib/hooks/use-route-legs";
import type { ItineraryItem } from "@/lib/types/database";
import type { TimeStatus } from "@/lib/utils/time-status";

export interface TripMapProps {
  stops: { item: ItineraryItem; status: TimeStatus }[];
  legs: RouteLeg[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Bản thu nhỏ chỉ để xem: không nút phóng, không kéo */
  preview?: boolean;
}

/** Leaflet chỉ chạy trên trình duyệt; khung chờ giữ đúng chỗ nên trang không giật. */
export const TripMap = dynamic<TripMapProps>(
  () => import("./trip-map-inner").then((mod) => mod.TripMapInner),
  { ssr: false, loading: () => <div className="h-full w-full" aria-busy="true" /> }
);
