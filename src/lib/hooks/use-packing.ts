"use client";

import { useRef, useState } from "react";
import { checkPackingItemAction } from "@/app/actions/prep";
import { useTrip } from "@/components/trips/trip-data";
import type { PackingItem } from "@/lib/types/database";
import { isPacked } from "@/lib/utils/packing";

/** Đánh dấu đồ đã xếp và chạy các thao tác khác của danh sách đồ, kèm lỗi để hiện ra. */
export function usePacking() {
  const { me, refresh } = useTrip();
  const [error, setError] = useState("");
  // Dấu vừa bấm, hiện ngay và giữ tới khi dữ liệu mới về để không nhấp nháy khi đánh dấu nhanh
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const tickNo = useRef<Record<string, number>>({});

  const packed = (item: PackingItem) => ticks[item.id] ?? isPacked(item, me.id);

  async function run(action: Promise<{ error: { message: string } | null }>) {
    const { error } = await action.catch(() => ({
      error: { message: "Không kết nối được máy chủ. Vui lòng thử lại." },
    }));
    setError(error?.message ?? "");
    await refresh("prep");
    return !error;
  }

  async function toggle(item: PackingItem) {
    const next = !packed(item);
    const no = (tickNo.current[item.id] ?? 0) + 1;
    tickNo.current[item.id] = no;
    setTicks((prev) => ({ ...prev, [item.id]: next }));
    await run(checkPackingItemAction(item.id, next));
    if (tickNo.current[item.id] !== no) return;
    setTicks((prev) => {
      const rest = { ...prev };
      delete rest[item.id];
      return rest;
    });
  }

  return { packed, toggle, run, error };
}
