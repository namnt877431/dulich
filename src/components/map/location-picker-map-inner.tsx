"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { Search } from "lucide-react";

const VIETNAM_CENTER: [number, number] = [16.047, 108.206];
const DEFAULT_ZOOM = 6;

type SearchHit = { lat: number; lon: number; displayName: string };

function PanToPick({
  lat,
  lng,
}: {
  lat: number | null;
  lng: number | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (lat == null || lng == null) return;
    map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.35 });
  }, [lat, lng, map]);
  return null;
}

function MapClickLayer({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export interface LocationPickerMapInnerProps {
  /** Đổi key khi mở dialog / mục khác để reset tâm bản đồ. */
  mapKey: string;
  latitude: number | null;
  longitude: number | null;
  onPositionChange: (lat: number, lng: number) => void;
  /** Khi chọn kết quả tìm OSM (có thể điền tên địa điểm). */
  onGeocodePick?: (lat: number, lng: number, displayName: string) => void;
}

export function LocationPickerMapInner({
  mapKey,
  latitude,
  longitude,
  onPositionChange,
  onGeocodePick,
}: LocationPickerMapInnerProps) {
  const hasPoint = latitude != null && longitude != null;
  const [searchQ, setSearchQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/geocode-search?q=${encodeURIComponent(q)}`,
          { signal: AbortSignal.timeout(12_000) }
        );
        const data = (await res.json()) as { results?: SearchHit[] };
        setHits(Array.isArray(data.results) ? data.results : []);
      } catch {
        setHits([]);
      } finally {
        setSearching(false);
      }
    }, 420);
    return () => clearTimeout(t);
  }, [searchQ]);

  useEffect(() => {
    function onDocDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setListOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  const icon = useMemo(
    () =>
      L.divIcon({
        className: "location-picker-dot",
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#A3E635;border:3px solid #000;box-shadow:2px 2px 0 #000"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    []
  );

  function selectHit(h: SearchHit) {
    onPositionChange(h.lat, h.lon);
    onGeocodePick?.(h.lat, h.lon, h.displayName);
    setSearchQ("");
    setHits([]);
    setListOpen(false);
  }

  return (
    <div ref={wrapRef} className="space-y-1">
      <div className="relative z-[5000]">
        <div className="relative flex items-center">
          <Search
            className="absolute left-2.5 text-black pointer-events-none"
            size={14}
            strokeWidth={2.5}
          />
          <input
            type="search"
            value={searchQ}
            onChange={(e) => {
              setSearchQ(e.target.value);
              setListOpen(true);
            }}
            onFocus={() => setListOpen(true)}
            placeholder="Tìm địa điểm (OSM / Nominatim)…"
            className="brutal-input w-full py-2 pl-8 pr-2 text-sm font-bold border-2 border-black rounded-none"
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={listOpen && hits.length > 0}
          />
        </div>
        {searching && (
          <p className="text-[10px] font-bold text-neutral-500 mt-0.5">
            Đang tìm…
          </p>
        )}
        {listOpen && hits.length > 0 && (
          <ul
            className="absolute left-0 right-0 top-full mt-0.5 max-h-40 overflow-y-auto border-2 border-black bg-white brutal-shadow z-[5001]"
            role="listbox"
          >
            {hits.map((h, i) => (
              <li key={`${h.lat}-${h.lon}-${i}`} role="option">
                <button
                  type="button"
                  className="w-full text-left px-2 py-1.5 text-[11px] font-bold hover:bg-[#A3E635] border-b border-black last:border-b-0"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectHit(h)}
                >
                  {h.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <MapContainer
        key={mapKey}
        center={VIETNAM_CENTER}
        zoom={DEFAULT_ZOOM}
        className="h-[220px] w-full border-2 border-black z-0 rounded-none"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickLayer onPick={onPositionChange} />
        <PanToPick lat={latitude} lng={longitude} />
        {hasPoint && (
          <Marker position={[latitude!, longitude!]} icon={icon} />
        )}
      </MapContainer>
    </div>
  );
}
