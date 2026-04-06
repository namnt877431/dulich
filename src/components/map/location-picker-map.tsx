"use client";

import dynamic from "next/dynamic";
import type { LocationPickerMapInnerProps } from "./location-picker-map-inner";

const Inner = dynamic(
  () =>
    import("./location-picker-map-inner").then((m) => m.LocationPickerMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[220px] w-full items-center justify-center border-2 border-black bg-neutral-100 text-xs font-black uppercase">
        Đang tải bản đồ…
      </div>
    ),
  }
);

export function LocationPickerMap(props: LocationPickerMapInnerProps) {
  return <Inner {...props} />;
}
