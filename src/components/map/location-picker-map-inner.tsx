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

/** Google/OSM: có tọa độ sẵn. Vietmap: chỉ có refId, lấy tọa độ khi chọn. */
type SearchHit =
  | { lat: number; lon: number; displayName: string; refId?: undefined }
  | { refId: string; name: string; address: string; displayName: string };

const SEARCH_DEBOUNCE_MS = 300;
const searchCache = new Map<string, SearchHit[]>();

function PanToPick({ lat, lng }: { lat: number | null; lng: number | null }) {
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
  mapVisible: boolean;
  /** Ô tìm kiếm ẩn đi khi đã có vị trí */
  searchVisible: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  /** Link thì nơi gọi tự đọc, ở đây không tìm kiếm */
  isLink: (value: string) => boolean;
  searchAction?: React.ReactNode;
  latitude: number | null;
  longitude: number | null;
  onPositionChange: (lat: number, lng: number) => void;
  /** Khi chọn kết quả tìm OSM (có thể điền tên địa điểm). */
  onGeocodePick?: (lat: number, lng: number, displayName: string) => void;
}

export function LocationPickerMapInner({
  mapVisible,
  searchVisible,
  query,
  onQueryChange,
  isLink,
  searchAction,
  latitude,
  longitude,
  onPositionChange,
  onGeocodePick,
}: LocationPickerMapInnerProps) {
  const hasPoint = latitude != null && longitude != null;
  const searchQ = isLink(query) ? "" : query;
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [resolvingPick, setResolvingPick] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  /** Ưu tiên kết quả gần điểm đang chọn (không làm effect tìm kiếm chạy lại). */
  const focusRef = useRef<{ lat: number; lng: number } | null>(null);
  focusRef.current = hasPoint ? { lat: latitude!, lng: longitude! } : null;

  useEffect(() => {
    const q = searchQ.trim();
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    const cached = searchCache.get(q.toLowerCase());
    if (cached) {
      setHits(cached);
      setSearching(false);
      return;
    }
    setSearching(true);
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        const focus = focusRef.current;
        if (focus) {
          params.set("lat", focus.lat.toFixed(4));
          params.set("lng", focus.lng.toFixed(4));
        }
        const res = await fetch(`/api/geocode-search?${params}`, {
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(12_000)]),
        });
        const data = (await res.json()) as { results?: SearchHit[] };
        if (ctrl.signal.aborted) return;
        const list = Array.isArray(data.results) ? data.results : [];
        searchCache.set(q.toLowerCase(), list);
        setHits(list);
        setSearching(false);
      } catch {
        if (ctrl.signal.aborted) return;
        setHits([]);
        setSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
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
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#2DD4BF;border:3px solid #fff;box-shadow:0 4px 12px -2px rgba(15,42,51,.45)"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      }),
    [],
  );

  function applyPick(lat: number, lon: number, label: string) {
    onPositionChange(lat, lon);
    onGeocodePick?.(lat, lon, label);
    onQueryChange("");
    setHits([]);
    setListOpen(false);
  }

  async function selectHit(h: SearchHit) {
    setSearchError(null);
    if (h.refId === undefined) {
      applyPick(h.lat, h.lon, h.displayName);
      return;
    }
    setResolvingPick(true);
    try {
      const res = await fetch(
        `/api/place-detail?refid=${encodeURIComponent(h.refId)}`,
        { signal: AbortSignal.timeout(10_000) },
      );
      const data = (await res.json()) as { lat?: number; lon?: number };
      if (
        !res.ok ||
        typeof data.lat !== "number" ||
        typeof data.lon !== "number"
      ) {
        throw new Error("no coords");
      }
      applyPick(data.lat, data.lon, h.name || h.displayName);
    } catch {
      setSearchError(
        "Không lấy được tọa độ địa điểm này. Thử kết quả khác hoặc chấm trên bản đồ.",
      );
    } finally {
      setResolvingPick(false);
    }
  }

  return (
    <div ref={wrapRef} className="space-y-2">
      <div className={searchVisible ? "relative z-[5000]" : "hidden"}>
        <label
          htmlFor="place-search"
          className="mb-1.5 block text-sm font-semibold"
        >
          Địa điểm
        </label>
        <div className="flex gap-2">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              className="pointer-events-none absolute left-4 size-[1.1rem] text-[#123640]/70"
              strokeWidth={2}
              aria-hidden
            />
            <input
              id="place-search"
              type="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => {
                onQueryChange(e.target.value);
                setListOpen(true);
              }}
              onFocus={() => setListOpen(true)}
              placeholder="Tên nơi hoặc link Maps"
              className="brutal-input h-12 w-full pl-11 pr-3 text-base"
              autoComplete="off"
              role="combobox"
              aria-controls="place-hits"
              aria-autocomplete="list"
              aria-expanded={listOpen && hits.length > 0}
            />
          </div>
          {searchAction}
        </div>
        {(searching || resolvingPick) && (
          <p className="mt-1.5 text-sm text-[#123640]/80">
            {resolvingPick ? "Đang lấy vị trí" : "Đang tìm"}
          </p>
        )}
        {searchError && !searching && !resolvingPick && (
          <p className="mt-1.5 text-sm font-semibold text-[#B42318]">
            {searchError}
          </p>
        )}
        {listOpen && hits.length > 0 && (
          <ul
            className="absolute inset-x-0 top-full z-[5001] mt-1 max-h-72 overflow-y-auto rounded-2xl border border-[#123640]/10 bg-white p-1 brutal-shadow"
            id="place-hits"
            role="listbox"
          >
            {hits.map((h, i) => (
              <li
                key={h.refId ?? `${h.lat}-${h.lon}-${i}`}
                role="option"
                aria-selected={false}
              >
                <button
                  type="button"
                  disabled={resolvingPick}
                  className="min-h-12 w-full rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-[#FFE9DA] disabled:opacity-60"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void selectHit(h)}
                >
                  {h.refId !== undefined && h.name ? (
                    <>
                      <span className="block">{h.name}</span>
                      {h.address && (
                        <span className="block text-[0.8rem] font-normal text-[#123640]/80">
                          {h.address}
                        </span>
                      )}
                    </>
                  ) : (
                    h.displayName
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {mapVisible ? (
        <MapContainer
          center={hasPoint ? [latitude!, longitude!] : VIETNAM_CENTER}
          zoom={hasPoint ? 14 : DEFAULT_ZOOM}
          className="z-0 h-36 w-full rounded-2xl"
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
      ) : null}
    </div>
  );
}
