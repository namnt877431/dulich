"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/types/database";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";

type TableName = keyof Database["public"]["Tables"];
type RowForTable<T extends TableName> = Database["public"]["Tables"][T]["Row"];

type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE";

interface RealtimeFilter {
  column: string;
  value: string;
}

export function useRealtimeSubscription<T extends TableName>(
  table: T,
  filter: RealtimeFilter | null,
  callback: (
    payload: RealtimePostgresChangesPayload<RowForTable<T>>,
    event: RealtimeEvent
  ) => void
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const supabase = createClient();
    const filterString = filter
      ? `${filter.column}=eq.${filter.value}`
      : undefined;

    const channel = supabase
      .channel(`realtime:${table}:${filterString ?? "all"}`)
      .on<RowForTable<T>>(
        "postgres_changes" as never,
        {
          event: "INSERT",
          schema: "public",
          table,
          ...(filterString ? { filter: filterString } : {}),
        } as never,
        (payload: RealtimePostgresChangesPayload<RowForTable<T>>) => {
          callbackRef.current(payload, "INSERT");
        }
      )
      .on<RowForTable<T>>(
        "postgres_changes" as never,
        {
          event: "UPDATE",
          schema: "public",
          table,
          ...(filterString ? { filter: filterString } : {}),
        } as never,
        (payload: RealtimePostgresChangesPayload<RowForTable<T>>) => {
          callbackRef.current(payload, "UPDATE");
        }
      )
      .on<RowForTable<T>>(
        "postgres_changes" as never,
        {
          event: "DELETE",
          schema: "public",
          table,
          ...(filterString ? { filter: filterString } : {}),
        } as never,
        (payload: RealtimePostgresChangesPayload<RowForTable<T>>) => {
          callbackRef.current(payload, "DELETE");
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [table, filter?.column, filter?.value]);
}
