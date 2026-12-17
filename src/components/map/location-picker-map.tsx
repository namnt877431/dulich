"use client";

import dynamic from "next/dynamic";
import type { LocationPickerMapInnerProps } from "./location-picker-map-inner";

const Inner = dynamic(
  () =>
    import("./location-picker-map-inner").then((m) => m.LocationPickerMapInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-12 w-full items-center rounded-xl bg-white/60 px-4 text-sm text-[#123640]/75">
        Đang tải ô tìm địa điểm
      </div>
    ),
  }
);

export function LocationPickerMap(props: LocationPickerMapInnerProps) {
  return <Inner {...props} />;
}
