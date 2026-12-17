"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { MapContainer, Marker, Polyline, TileLayer, useMap, ZoomControl } from "react-leaflet";
import type { TimeStatus } from "@/lib/utils/time-status";
import type { TripMapProps } from "./trip-map";

function pinIcon(index: number, status: TimeStatus, selected: boolean, preview: boolean): L.DivIcon {
  const size = preview ? 24 : selected ? 46 : 36;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    html: `<span class="map-pin" data-status="${status}" data-selected="${selected}">${index}</span>`,
  });
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Chừa chỗ cho thanh chọn ngày ở trên và hàng thẻ ở dưới (điện thoại). */
function viewPadding(preview: boolean): L.FitBoundsOptions {
  if (preview) return { paddingTopLeft: [28, 58], paddingBottomRight: [28, 26], maxZoom: 14 };
  const narrow = window.innerWidth < 768;
  return {
    paddingTopLeft: [40, 84],
    paddingBottomRight: [40, narrow ? 132 : 48],
    maxZoom: 15,
  };
}

function Camera({
  points,
  selected,
  preview,
}: {
  points: [number, number][];
  selected: [number, number] | null;
  preview: boolean;
}) {
  const map = useMap();
  const key = points.join("|");
  const drawn = useRef(key);

  useEffect(() => {
    // Lần đầu MapContainer đã đặt đúng khung nhìn
    if (drawn.current === key) return;
    drawn.current = key;
    if (points.length === 0) return;
    map.fitBounds(L.latLngBounds(points), { ...viewPadding(preview), animate: !calm() });
  }, [map, key, points, preview]);

  const lat = selected?.[0];
  const lng = selected?.[1];
  useEffect(() => {
    if (lat == null || lng == null) return;
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.7, animate: !calm() });
  }, [map, lat, lng]);

  return null;
}

export function TripMapInner({ stops, legs, selectedId, onSelect, preview = false }: TripMapProps) {
  const points = useMemo<[number, number][]>(
    () => stops.map(({ item }) => [item.latitude!, item.longitude!]),
    [stops]
  );
  const status = new Map(stops.map((s) => [s.item.id, s.status]));
  const chosen = stops.find((s) => s.item.id === selectedId)?.item;

  return (
    <MapContainer
      {...(points.length > 0
        ? { bounds: L.latLngBounds(points), boundsOptions: viewPadding(preview) }
        : { center: [16.047, 108.206] as [number, number], zoom: 6 })}
      scrollWheelZoom={!preview}
      dragging={!preview}
      zoomControl={false}
      className={`trip-map h-full w-full ${preview ? "trip-map-preview" : ""}`}
      style={{ zIndex: 0 }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {preview ? null : (
        <ZoomControl position="bottomright" zoomInTitle="Phóng to" zoomOutTitle="Thu nhỏ" />
      )}
      <Camera
        points={points}
        preview={preview}
        selected={chosen ? [chosen.latitude!, chosen.longitude!] : null}
      />

      {legs.map((leg) => {
        const past = status.get(leg.toId) === "past";
        const near = selectedId === leg.toId || selectedId === leg.fromId;
        const dash = leg.route.isFallback ? "2 10" : undefined;
        return [
          <Polyline
            key={`${leg.fromId}-${leg.toId}-rim`}
            positions={leg.route.geometry}
            interactive={false}
            pathOptions={{ color: "#FFFFFF", weight: preview ? 5 : near ? 10 : 8, opacity: 0.9 }}
          />,
          <Polyline
            key={`${leg.fromId}-${leg.toId}`}
            positions={leg.route.geometry}
            interactive={false}
            pathOptions={{
              color: past ? "#6F8990" : near ? "#D64C15" : "#123640",
              weight: preview ? 2.5 : near ? 5 : 4,
              opacity: 1,
              dashArray: dash,
            }}
          />,
        ];
      })}

      {stops.map(({ item, status: s }, i) => (
        <Marker
          key={item.id}
          position={[item.latitude!, item.longitude!]}
          icon={pinIcon(i + 1, s, item.id === selectedId, preview)}
          zIndexOffset={item.id === selectedId ? 1000 : s === "past" ? 0 : 500}
          title={item.title}
          alt={item.title}
          eventHandlers={{ click: () => onSelect(item.id) }}
        />
      ))}
    </MapContainer>
  );
}
