"use client";

import { useEffect, useMemo, useState } from "react";
import { cachedRoute, estimateRoute, fetchRoute, formatDistance, formatDuration, type RouteSegment } from "@/lib/services/osrm";
import type { ItineraryItem } from "@/lib/types/database";

export interface RouteLeg {
  fromId: string;
  toId: string;
  from: [number, number];
  to: [number, number];
  /** `isFallback` là số ước lượng, được thay khi có tuyến đường thật */
  route: RouteSegment;
}

export function describeLegs(legs: RouteLeg[]): string {
  const distance = legs.reduce((sum, l) => sum + l.route.distance, 0);
  const duration = legs.reduce((sum, l) => sum + l.route.duration, 0);
  const rough = legs.some((l) => l.route.isFallback);
  return `${rough ? "khoảng " : ""}${formatDistance(distance)}, ${formatDuration(duration)}`;
}

/** Các chặng đường nối những điểm có tọa độ, theo đúng thứ tự truyền vào. */
export function useRouteLegs(items: ItineraryItem[]): RouteLeg[] {
  const [routes, setRoutes] = useState<Record<string, RouteSegment>>({});

  const legs = useMemo(() => {
    const stops = items.filter((i) => i.latitude != null && i.longitude != null);
    return stops.slice(1).map((to, i) => {
      const from = stops[i];
      const a: [number, number] = [from.latitude!, from.longitude!];
      const b: [number, number] = [to.latitude!, to.longitude!];
      return { key: `${a}|${b}`, fromId: from.id, toId: to.id, from: a, to: b };
    });
  }, [items]);

  useEffect(() => {
    let alive = true;
    for (const leg of legs) {
      if (cachedRoute(leg.from, leg.to)) continue;
      void fetchRoute(leg.from, leg.to).then((route) => {
        if (alive) setRoutes((prev) => ({ ...prev, [leg.key]: route }));
      });
    }
    return () => {
      alive = false;
    };
  }, [legs]);

  return useMemo(
    () =>
      legs.map(({ key, ...leg }) => ({
        ...leg,
        route: cachedRoute(leg.from, leg.to) ?? routes[key] ?? estimateRoute(leg.from, leg.to),
      })),
    [legs, routes]
  );
}
