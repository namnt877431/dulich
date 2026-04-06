"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { CalendarPlus, Loader2, Navigation, CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ItineraryItem } from "@/lib/types/database";
import { getItemTimeStatus } from "@/lib/utils/time-status";
import { ItineraryDay } from "@/components/itinerary/itinerary-day";
import type { RouteMap } from "@/components/itinerary/itinerary-day";
import { AddItemDialog } from "@/components/itinerary/add-item-dialog";
import { PocketGuideExport } from "@/components/itinerary/pocket-guide-export";
import { fetchRoute, formatDistance, formatDuration } from "@/lib/services/osrm";

export default function ItineraryPage() {
  const params = useParams<{ id: string }>();
  const tripId = params.id;

  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [extraDays, setExtraDays] = useState<number[]>([]);
  const [tripName, setTripName] = useState("");
  const [tripStartDate, setTripStartDate] = useState("");
  const [tripEndDate, setTripEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogDayNumber, setDialogDayNumber] = useState(1);
  const [editItem, setEditItem] = useState<ItineraryItem | null>(null);
  const [routeMap, setRouteMap] = useState<RouteMap>({});
  const routeFetchIdRef = useRef(0);

  const supabase = useMemo(() => createClient(), []);

  const fetchItems = useCallback(async () => {
    const [itemsRes, tripRes] = await Promise.all([
      supabase
        .from("itinerary_items")
        .select("*")
        .eq("trip_id", tripId)
        .order("day_number", { ascending: true })
        .order("sort_order", { ascending: true }),
      supabase
        .from("trips")
        .select("name, start_date, end_date")
        .eq("id", tripId)
        .single(),
    ]);

    if (!itemsRes.error && itemsRes.data) {
      setItems(itemsRes.data);
    }
    if (!tripRes.error && tripRes.data) {
      setTripName(tripRes.data.name ?? "");
      setTripStartDate(tripRes.data.start_date);
      setTripEndDate(tripRes.data.end_date);
    }
    setLoading(false);
  }, [tripId, supabase]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  useEffect(() => {
    const channel = supabase
      .channel(`itinerary-${tripId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "itinerary_items",
          filter: `trip_id=eq.${tripId}`,
        },
        () => {
          fetchItems();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tripId, supabase, fetchItems]);

  const sortedAllItems = useMemo(
    () =>
      [...items].sort((a, b) => {
        if (a.day_number !== b.day_number) return a.day_number - b.day_number;
        return a.sort_order - b.sort_order;
      }),
    [items]
  );

  useEffect(() => {
    const withCoords = sortedAllItems.filter(
      (i) => i.latitude != null && i.longitude != null
    );
    if (withCoords.length < 2) {
      setRouteMap({});
      return;
    }

    const pairs: { key: string; from: [number, number]; to: [number, number] }[] = [];

    for (let i = 0; i < sortedAllItems.length - 1; i++) {
      const a = sortedAllItems[i];
      const b = sortedAllItems[i + 1];
      if (a.latitude == null || a.longitude == null) continue;
      if (b.latitude == null || b.longitude == null) continue;
      pairs.push({
        key: `${a.id}→${b.id}`,
        from: [a.latitude, a.longitude],
        to: [b.latitude, b.longitude],
      });
    }

    if (pairs.length === 0) return;

    const id = ++routeFetchIdRef.current;

    setRouteMap((prev) => {
      const next: RouteMap = {};
      for (const p of pairs) {
        next[p.key] = prev[p.key] ?? { route: null, loading: true };
      }
      return next;
    });

    for (const pair of pairs) {
      fetchRoute(pair.from, pair.to).then((route) => {
        if (id !== routeFetchIdRef.current) return;
        setRouteMap((prev) => ({
          ...prev,
          [pair.key]: { route, loading: false },
        }));
      });
    }
  }, [sortedAllItems]);

  const totalRouteDistance = useMemo(
    () =>
      Object.values(routeMap).reduce(
        (sum, r) => sum + (r.route?.distance ?? 0),
        0
      ),
    [routeMap]
  );

  const totalRouteDuration = useMemo(
    () =>
      Object.values(routeMap).reduce(
        (sum, r) => sum + (r.route?.duration ?? 0),
        0
      ),
    [routeMap]
  );

  const routesLoading = Object.values(routeMap).some((r) => r.loading);

  const itemsByDay = items.reduce<Record<number, ItineraryItem[]>>(
    (acc, item) => {
      const day = item.day_number;
      if (!acc[day]) acc[day] = [];
      acc[day].push(item);
      return acc;
    },
    {}
  );

  const dayNumbers = useMemo(() => {
    const fromItems = Object.keys(itemsByDay).map(Number);
    const merged = Array.from(new Set([...fromItems, ...extraDays]));
    merged.sort((a, b) => a - b);
    if (merged.length === 0 && !loading) {
      merged.push(1);
    }
    return merged;
  }, [itemsByDay, extraDays, loading]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(KeyboardSensor)
  );

  function findItemDay(itemId: string): number | null {
    for (const item of items) {
      if (item.id === itemId) return item.day_number;
    }
    return null;
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeDay = findItemDay(activeId);
    const overDay = findItemDay(overId);

    if (activeDay === null || overDay === null) return;

    if (activeDay === overDay) {
      const dayItems = [...(itemsByDay[activeDay] || [])].sort(
        (a, b) => a.sort_order - b.sort_order
      );
      const oldIndex = dayItems.findIndex((i) => i.id === activeId);
      const newIndex = dayItems.findIndex((i) => i.id === overId);

      if (oldIndex === -1 || newIndex === -1) return;

      const reordered = arrayMove(dayItems, oldIndex, newIndex);

      const updatedItems = items.map((item) => {
        const idx = reordered.findIndex((r) => r.id === item.id);
        if (idx !== -1) return { ...item, sort_order: idx };
        return item;
      });
      setItems(updatedItems);

      const updates = reordered.map((item, idx) => ({
        id: item.id,
        trip_id: item.trip_id,
        day_number: item.day_number,
        sort_order: idx,
        title: item.title,
        category: item.category,
      }));

      await supabase.from("itinerary_items").upsert(updates);
    } else {
      const updatedItems = items.map((item) => {
        if (item.id === activeId) {
          return { ...item, day_number: overDay };
        }
        return item;
      });
      setItems(updatedItems);

      await supabase
        .from("itinerary_items")
        .update({ day_number: overDay })
        .eq("id", activeId);
    }
  }

  function handleAddItem(dayNumber: number) {
    setEditItem(null);
    setDialogDayNumber(dayNumber);
    setDialogOpen(true);
  }

  function handleEditItem(item: ItineraryItem) {
    setEditItem(item);
    setDialogDayNumber(item.day_number);
    setDialogOpen(true);
  }

  async function handleDeleteItem(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await supabase.from("itinerary_items").delete().eq("id", id);
  }

  function handleAddDay() {
    const maxDay = dayNumbers.length > 0 ? Math.max(...dayNumbers) : 0;
    const newDay = maxDay + 1;
    setExtraDays((prev) => [...prev, newDay]);
  }

  const nextSortOrder = (dayNum: number) =>
    (itemsByDay[dayNum]?.length ?? 0);

  const pastCount = useMemo(
    () =>
      tripStartDate
        ? items.filter(
            (i) =>
              getItemTimeStatus(i.day_number, i.start_time, i.end_time, tripStartDate) === "past"
          ).length
        : 0,
    [items, tripStartDate]
  );
  const progressPercent = items.length > 0 ? Math.round((pastCount / items.length) * 100) : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2
          size={40}
          strokeWidth={2.5}
          className="animate-spin text-gray-400"
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-2 py-8">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <h1 className="brutal-heading text-2xl sm:text-3xl">LỊCH TRÌNH</h1>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 sm:justify-end">
          <PocketGuideExport
            tripName={tripName}
            startDate={tripStartDate}
            endDate={tripEndDate}
            items={items}
          />
          {totalRouteDistance > 0 && (
            <div className="flex items-center gap-3">
              <div className="brutal-badge bg-white text-black text-xs">
                <Navigation size={11} strokeWidth={2.5} className="mr-1" />
                {routesLoading ? "..." : formatDistance(totalRouteDistance)}
              </div>
              <div className="brutal-badge bg-white text-black text-xs">
                {routesLoading ? "..." : formatDuration(totalRouteDuration)}
              </div>
            </div>
          )}
        </div>
      </div>

      {items.length > 0 && (
        <div className="mb-6 brutal-card p-3 sm:p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} strokeWidth={2.5} className="text-gray-500" />
              <span className="text-xs font-black uppercase text-gray-500">
                Tiến độ chuyến đi
              </span>
            </div>
            <span className="text-sm font-black">
              {pastCount}/{items.length} hoạt động
              <span className="ml-1.5 text-xs font-bold text-gray-400">({progressPercent}%)</span>
            </span>
          </div>
          <div className="h-3 w-full border-2 border-black bg-gray-100 overflow-hidden">
            <div
              className="h-full bg-[#A3E635] transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-col gap-6">
          {dayNumbers.map((day, dayIdx) => {
            let prevDayLastItemId: string | undefined;
            if (dayIdx > 0) {
              const prevDay = dayNumbers[dayIdx - 1];
              const prevItems = (itemsByDay[prevDay] || [])
                .slice()
                .sort((a, b) => a.sort_order - b.sort_order);
              const lastWithCoords = [...prevItems]
                .reverse()
                .find((i) => i.latitude != null && i.longitude != null);
              prevDayLastItemId = lastWithCoords?.id;
            }

            return (
              <ItineraryDay
                key={day}
                dayNumber={day}
                items={itemsByDay[day] || []}
                routeMap={routeMap}
                tripStartDate={tripStartDate}
                prevDayLastItemId={prevDayLastItemId}
                onAddItem={handleAddItem}
                onDeleteItem={handleDeleteItem}
                onUpdateItem={handleEditItem}
              />
            );
          })}
        </div>
      </DndContext>

      <button
        type="button"
        onClick={handleAddDay}
        className="brutal-btn-blue w-full py-3 mt-6 flex items-center justify-center gap-2 text-sm"
      >
        <CalendarPlus size={18} strokeWidth={2.5} />
        THÊM NGÀY
      </button>

      <AddItemDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        tripId={tripId}
        dayNumber={dialogDayNumber}
        sortOrder={nextSortOrder(dialogDayNumber)}
        editItem={editItem}
        onSaved={fetchItems}
      />
    </div>
  );
}
