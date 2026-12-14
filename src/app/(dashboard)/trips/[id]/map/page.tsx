"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { listItineraryAction } from "@/app/actions/itinerary";
import { getTripAction } from "@/app/actions/trips";
import { useTripEvents } from "@/lib/hooks/use-trip-events";
import type { ItineraryItem } from "@/lib/types/database";
import { TripMap } from "@/components/map/trip-map";
import { MapLegend } from "@/components/map/map-legend";
import { MapDayFilter } from "@/components/map/map-day-filter";
import { MapStatusFilter } from "@/components/map/map-status-filter";
import { getItemTimeStatus, type TimeStatus } from "@/lib/utils/time-status";

const ALL_CATEGORIES = ["transport", "accommodation", "activity", "food", "other"];
const ALL_STATUSES: TimeStatus[] = ["upcoming", "active", "past"];

export default function TripMapPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [tripStartDate, setTripStartDate] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [activeCategories, setActiveCategories] = useState<Set<string>>(
    () => new Set(ALL_CATEGORIES)
  );
  const [activeDays, setActiveDays] = useState<Set<number>>(() => new Set());
  const [activeStatuses, setActiveStatuses] = useState<Set<TimeStatus>>(
    () => new Set(ALL_STATUSES)
  );

  const uniqueDays = useMemo(
    () => [...new Set(items.map((i) => i.day_number))].sort((a, b) => a - b),
    [items]
  );

  useEffect(() => {
    setActiveCategories(new Set(ALL_CATEGORIES));
    setActiveStatuses(new Set(ALL_STATUSES));
    setActiveDays(new Set());
  }, [tripId]);

  useEffect(() => {
    setActiveDays((prev) => {
      const next = new Set([...prev].filter((d) => uniqueDays.includes(d)));
      if (next.size === 0 && uniqueDays.length > 0) {
        return new Set(uniqueDays);
      }
      return next;
    });
  }, [uniqueDays.join(",")]);

  const fetchItems = useCallback(async () => {
    const { data, error } = await listItineraryAction(tripId);
    if (!error && data) {
      setItems(data.filter((i) => i.latitude != null && i.longitude != null));
    }
  }, [tripId]);

  useEffect(() => {
    let alive = true;
    async function fetchData() {
      setLoading(true);
      const [tripRes] = await Promise.all([getTripAction(tripId), fetchItems()]);
      if (!alive) return;
      if (!tripRes.error && tripRes.data) {
        setTripStartDate(tripRes.data.start_date);
      }
      setLoading(false);
    }
    fetchData();
    return () => {
      alive = false;
    };
  }, [tripId, fetchItems]);

  useTripEvents(tripId, ["itinerary"], () => {
    void fetchItems();
  });

  const toggleCategory = useCallback((category: string) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);

  const toggleDay = useCallback((day: number) => {
    setActiveDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  }, []);

  const toggleStatus = useCallback((status: TimeStatus) => {
    setActiveStatuses((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });
  }, []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return ALL_CATEGORIES.filter((cat) => (counts[cat] ?? 0) > 0).map(
      (category) => ({ category, count: counts[category] })
    );
  }, [items]);

  const dayCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const item of items) {
      counts[item.day_number] = (counts[item.day_number] ?? 0) + 1;
    }
    return uniqueDays.map((day) => ({ day, count: counts[day] ?? 0 }));
  }, [items, uniqueDays]);

  const statusCounts = useMemo(() => {
    const counts: Record<TimeStatus, number> = {
      upcoming: 0,
      active: 0,
      past: 0,
    };
    if (!tripStartDate) {
      return ALL_STATUSES.map((status) => ({ status, count: 0 }));
    }
    for (const item of items) {
      const st = getItemTimeStatus(
        item.day_number,
        item.start_time,
        item.end_time,
        tripStartDate
      );
      counts[st]++;
    }
    return ALL_STATUSES.map((status) => ({ status, count: counts[status] }));
  }, [items, tripStartDate]);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/60 border-t-[#0E7490]" />
          <span className="font-bold">
            Đang tải bản đồ...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-3 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="brutal-heading text-2xl">Bản đồ</h1>
        <div className="flex max-w-full flex-col gap-3 sm:items-end">
          {categoryCounts.length > 0 && (
            <MapLegend
              categories={categoryCounts}
              activeCategories={activeCategories}
              onToggle={toggleCategory}
            />
          )}
          {dayCounts.length > 0 && (
            <MapDayFilter
              days={dayCounts}
              activeDays={activeDays}
              onToggle={toggleDay}
            />
          )}
          {statusCounts.some((s) => s.count > 0) && (
            <MapStatusFilter
              statuses={statusCounts}
              activeStatuses={activeStatuses}
              onToggle={toggleStatus}
            />
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="brutal-card flex h-[400px] flex-col items-center justify-center gap-3 p-8 text-center">
          <span className="text-4xl">🗺️</span>
          <p className="brutal-heading text-lg">Chưa có địa điểm</p>
          <p className="text-sm text-gray-500">
            Thêm mục lịch trình có tọa độ để xem trên bản đồ.
          </p>
        </div>
      ) : (
        <TripMap
          items={items}
          activeCategories={activeCategories}
          activeDayNumbers={activeDays}
          activeStatuses={activeStatuses}
          tripStartDate={tripStartDate}
        />
      )}
    </div>
  );
}
