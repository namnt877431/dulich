"use client";

import { useEffect } from "react";
import { useTripTitle } from "@/components/trips/trip-title-context";

/** Đồng bộ tên chuyến đi lên navbar (dưới logo). Reset khi rời trang chuyến. */
export function TripTitleSync({ name }: { name: string }) {
  const { setTripTitle } = useTripTitle();

  useEffect(() => {
    setTripTitle(name);
    return () => setTripTitle(null);
  }, [name, setTripTitle]);

  return null;
}
