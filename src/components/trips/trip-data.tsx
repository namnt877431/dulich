"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { listExpensesAction } from "@/app/actions/expenses";
import { listItineraryAction } from "@/app/actions/itinerary";
import { listMembersAction } from "@/app/actions/members";
import { listPrepAction } from "@/app/actions/prep";
import { getTripAction } from "@/app/actions/trips";
import { TripTitleSync } from "@/components/trips/trip-title-sync";
import { useRouteLegs, type RouteLeg } from "@/lib/hooks/use-route-legs";
import { useTripEvents, type TripTopic } from "@/lib/hooks/use-trip-events";
import type {
  ExpenseWithSplits,
  ItineraryItem,
  PackingItem,
  Profile,
  Trip,
  TripMember,
  TripNote,
} from "@/lib/types/database";

export type TripMemberWithProfile = TripMember & { profiles: Profile };

export interface TripSnapshot {
  trip: Trip;
  members: TripMemberWithProfile[];
  items: ItineraryItem[];
  expenses: ExpenseWithSplits[];
  packing: PackingItem[];
  notes: TripNote[];
  me: Profile;
  /** Lúc server đọc dữ liệu (ms) */
  fetchedAt: number;
}

interface TripData extends Omit<TripSnapshot, "fetchedAt"> {
  tripId: string;
  isOwner: boolean;
  canEdit: boolean;
  /** Mọi chặng đường của chuyến, theo thứ tự lịch trình */
  legs: RouteLeg[];
  /** Giờ hiện tại, nhích mỗi 30 giây. Lần vẽ đầu dùng giờ server để khớp HTML. */
  now: number;
  setTrip: React.Dispatch<React.SetStateAction<Trip>>;
  setPacking: React.Dispatch<React.SetStateAction<PackingItem[]>>;
  setItems: React.Dispatch<React.SetStateAction<ItineraryItem[]>>;
  setMembers: React.Dispatch<React.SetStateAction<TripMemberWithProfile[]>>;
  refresh: (topic: TripTopic | "*") => Promise<void>;
}

const TripDataContext = createContext<TripData | null>(null);

const TOPICS: readonly TripTopic[] = ["trip", "members", "itinerary", "expenses", "prep"];
const STALE_MS = 15_000;

/**
 * Dữ liệu của một chuyến đi, giữ ở layout nên sống suốt khi chuyển tab:
 * đổi tab không phải tải lại, và chỉ có một kết nối realtime cho cả 5 tab.
 */
export function TripDataProvider({
  initial,
  children,
}: {
  initial: TripSnapshot;
  children: React.ReactNode;
}) {
  const tripId = initial.trip.id;
  const [trip, setTrip] = useState(initial.trip);
  const [members, setMembers] = useState(initial.members);
  const [items, setItems] = useState(initial.items);
  const [expenses, setExpenses] = useState(initial.expenses);
  const [packing, setPacking] = useState(initial.packing);
  const [notes, setNotes] = useState(initial.notes);
  const [now, setNow] = useState(initial.fetchedAt);

  const refresh = useCallback(
    async (topic: TripTopic | "*") => {
      const want = (t: TripTopic) => topic === "*" || topic === t;
      await Promise.all([
        want("trip") && getTripAction(tripId).then((r) => r.data && setTrip(r.data)),
        want("members") && listMembersAction(tripId).then((r) => r.data && setMembers(r.data)),
        want("itinerary") && listItineraryAction(tripId).then((r) => r.data && setItems(r.data)),
        want("prep") &&
          listPrepAction(tripId).then((r) => {
            if (!r.data) return;
            setPacking(r.data.packing);
            setNotes(r.data.notes);
          }),
        want("expenses") && listExpensesAction(tripId).then((r) => r.data && setExpenses(r.data)),
      ]);
    },
    [tripId]
  );

  useTripEvents(tripId, TOPICS, (topic) => void refresh(topic));

  // Quay lại chuyến từ bộ nhớ đệm của router: dữ liệu ban đầu có thể đã cũ
  const fetchedAt = useRef(initial.fetchedAt);
  useEffect(() => {
    if (Math.abs(Date.now() - fetchedAt.current) > STALE_MS) void refresh("*");
  }, [refresh]);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  // Dịch vụ chỉ đường mất vài giây: tính sẵn để mở Lịch trình hay Bản đồ là có ngay
  const ordered = useMemo(
    () => [...items].sort((a, b) => a.day_number - b.day_number || a.sort_order - b.sort_order),
    [items]
  );
  const legs = useRouteLegs(ordered);

  const role = members.find((m) => m.user_id === initial.me.id)?.role;

  const value = useMemo<TripData>(
    () => ({
      tripId,
      trip,
      members,
      items,
      expenses,
      packing,
      notes,
      me: initial.me,
      isOwner: role === "owner",
      canEdit: role === "owner" || role === "editor",
      legs,
      now,
      setTrip,
      setPacking,
      setItems,
      setMembers,
      refresh,
    }),
    [tripId, trip, members, items, expenses, packing, notes, initial.me, role, legs, now, refresh]
  );

  return (
    <TripDataContext.Provider value={value}>
      <TripTitleSync name={trip.name} />
      {children}
    </TripDataContext.Provider>
  );
}

export function useTrip(): TripData {
  const ctx = useContext(TripDataContext);
  if (!ctx) throw new Error("useTrip phải nằm trong TripDataProvider");
  return ctx;
}
