"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useRef, useState, Fragment } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup, Polyline, Tooltip, useMap } from "react-leaflet";
import type { LatLngExpression } from "leaflet";
import type { ItineraryItem } from "@/lib/types/database";
import {
  getItemTimeStatus,
  getStatusColor,
  type TimeStatus,
} from "@/lib/utils/time-status";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { createBrutalMarkerIcon } from "./map-marker";
import {
  fetchRoutes,
  formatDistance,
  formatDuration,
  type RouteSegment,
} from "@/lib/services/osrm";
import type { TripMapProps } from "./trip-map";

const DEFAULT_CENTER: LatLngExpression = [16.047, 108.206];
const DEFAULT_ZOOM = 6;

const CATEGORY_LABELS_VI: Record<string, string> = {
  transport: "Di chuyển",
  accommodation: "Chỗ ở",
  activity: "Hoạt động",
  food: "Ẩm thực",
  other: "Khác",
};

const STATUS_LABELS_VI: Record<TimeStatus, string> = {
  upcoming: "Chưa đi",
  active: "Đang diễn ra",
  past: "Đã đi",
};

function sortItems(items: ItineraryItem[]): ItineraryItem[] {
  return [...items].sort((a, b) => {
    if (a.day_number !== b.day_number) return a.day_number - b.day_number;
    return a.sort_order - b.sort_order;
  });
}

function getSegmentStyle(fromStatus: TimeStatus, toStatus: TimeStatus) {
  let color = "#0F2A33";
  let opacity = 0.85;
  if (fromStatus === "past" && toStatus === "past") {
    color = "#6B7280";
    opacity = 0.6;
  } else if (fromStatus === "active" || toStatus === "active") {
    color = "#FB923C";
    opacity = 0.95;
  } else if (fromStatus === "upcoming" && toStatus === "upcoming") {
    color = "#0E7490";
    opacity = 0.8;
  }
  return { color, opacity };
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 0) return;

    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }

    const bounds = L.latLngBounds(points.map((p) => L.latLng(p[0], p[1])));
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
  }, [map, points]);

  return null;
}

function RouteLabelMarker({
  position,
  distance,
  duration,
  color,
}: {
  position: LatLngExpression;
  distance: number;
  duration: number;
  color: string;
}) {
  const markerRef = useRef<L.Marker>(null);

  const icon = useMemo(
    () =>
      L.divIcon({
        className: "",
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: "",
      }),
    []
  );

  return (
    <Marker ref={markerRef} position={position} icon={icon} interactive={false}>
      <Tooltip
        permanent
        direction="center"
        className="route-label-tooltip"
      >
        <div
          style={{
            background: "rgba(255,255,255,0.85)",
            border: `1px solid ${color}`,
            borderRadius: "9999px",
            padding: "2px 8px",
            fontWeight: 600,
            fontSize: "10px",
            fontVariantNumeric: "tabular-nums",
            whiteSpace: "nowrap",
            boxShadow: "0 4px 12px -4px rgba(15,42,51,0.3)",
            lineHeight: 1.3,
            textAlign: "center",
          }}
        >
          <div>{formatDistance(distance)}</div>
          <div style={{ color: "#666", fontSize: "9px" }}>{formatDuration(duration)}</div>
        </div>
      </Tooltip>
    </Marker>
  );
}

export function TripMapInner({
  items,
  activeCategories,
  activeDayNumbers,
  activeStatuses,
  tripStartDate,
}: TripMapProps) {
  const sorted = useMemo(() => sortItems(items), [items]);
  const [routes, setRoutes] = useState<RouteSegment[]>([]);
  const [routesLoading, setRoutesLoading] = useState(false);
  const fetchIdRef = useRef(0);

  const visibleItems = useMemo(
    () =>
      sorted.filter((item) => {
        if (item.latitude == null || item.longitude == null) return false;
        if (!activeCategories.has(item.category)) return false;
        if (!activeDayNumbers.has(item.day_number)) return false;
        const status = getItemTimeStatus(
          item.day_number,
          item.start_time,
          item.end_time,
          tripStartDate
        );
        if (!activeStatuses.has(status)) return false;
        return true;
      }),
    [sorted, activeCategories, activeDayNumbers, activeStatuses, tripStartDate]
  );

  const itemStatuses = useMemo(
    () =>
      visibleItems.map((item) =>
        getItemTimeStatus(item.day_number, item.start_time, item.end_time, tripStartDate)
      ),
    [visibleItems, tripStartDate]
  );

  const points: [number, number][] = useMemo(
    () => visibleItems.map((item) => [item.latitude!, item.longitude!]),
    [visibleItems]
  );

  useEffect(() => {
    if (points.length < 2) {
      setRoutes([]);
      return;
    }

    const id = ++fetchIdRef.current;
    setRoutesLoading(true);

    fetchRoutes(points).then((results) => {
      if (id !== fetchIdRef.current) return;
      setRoutes(results);
      setRoutesLoading(false);
    });
  }, [points]);

  const center: LatLngExpression = useMemo(() => {
    if (visibleItems.length === 0) return DEFAULT_CENTER;
    const lats = visibleItems.map((i) => i.latitude!);
    const lngs = visibleItems.map((i) => i.longitude!);
    return [
      (Math.min(...lats) + Math.max(...lats)) / 2,
      (Math.min(...lngs) + Math.max(...lngs)) / 2,
    ];
  }, [visibleItems]);

  const totalDistance = routes.reduce((sum, r) => sum + (r?.distance ?? 0), 0);
  const totalDuration = routes.reduce((sum, r) => sum + (r?.duration ?? 0), 0);

  return (
    <div className="flex flex-col gap-2">
      {sorted.length > 0 && visibleItems.length === 0 && (
        <p className="border border-white/70 bg-[#FEF3C7] px-3 py-2 text-xs font-bold text-[#0F2A33] rounded-lg">
          Không có địa điểm nào khớp bộ lọc. Thử bật thêm ngày hoặc trạng thái.
        </p>
      )}
      {visibleItems.length >= 2 && (
        <div className="flex flex-wrap gap-3 items-center">
          <div className="brutal-badge bg-white/70 text-[#0F2A33] text-xs">
            Tổng quãng đường: <strong>{routesLoading ? "..." : formatDistance(totalDistance)}</strong>
          </div>
          <div className="brutal-badge bg-white/70 text-[#0F2A33] text-xs">
            Tổng thời gian: <strong>{routesLoading ? "..." : formatDuration(totalDuration)}</strong>
          </div>
          {routesLoading && (
            <span className="text-xs text-gray-500 font-bold animate-pulse">
              Đang tính tuyến đường...
            </span>
          )}
          {!routesLoading && routes.some((r) => r.isFallback) && (
            <span className="text-[10px] font-bold text-amber-900">
              Một số đoạn dùng đường chim bay (OSRM timeout / chặn mạng).
            </span>
          )}
        </div>
      )}

      <div className="brutal-card overflow-hidden" style={{ height: "calc(100vh - 260px)", minHeight: "500px" }}>
        <MapContainer
          center={center}
          zoom={DEFAULT_ZOOM}
          scrollWheelZoom
          className="h-full w-full"
          style={{ zIndex: 0 }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds points={points} />

          {visibleItems.map((item, idx) => {
            const status = itemStatuses[idx];
            const statusLabel = STATUS_LABELS_VI[status];
            const categoryLabel = CATEGORY_LABELS_VI[item.category] ?? item.category;
            const statusColor = getStatusColor(status);

            const routeToHere = idx > 0 ? routes[idx - 1] : null;

            return (
              <Marker
                key={item.id}
                position={[item.latitude!, item.longitude!]}
                icon={createBrutalMarkerIcon(idx + 1, item.category, status)}
              >
                <Popup>
                  <div className="min-w-[200px] p-0">
                    <div
                      className="px-3 py-1.5 font-semibold text-sm border-b border-white/70 flex items-center justify-between"
                      style={{ backgroundColor: statusColor }}
                    >
                      <span>{categoryLabel}</span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full border border-white/70 font-semibold"
                        style={{
                          backgroundColor: status === "past" ? "#6B7280" : "#fff",
                          color: status === "past" ? "#fff" : "#0F2A33",
                        }}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <div className="px-3 py-2">
                      <p className="font-bold text-sm mb-1">{item.title}</p>
                      {item.location_name && (
                        <p className="text-xs text-gray-600">{item.location_name}</p>
                      )}
                      <div className="mt-1.5 flex items-center gap-2 text-xs tabular-nums">
                        <span className="brutal-badge text-[10px] py-0 px-1">
                          Ngày {item.day_number}
                        </span>
                        {item.start_time && (
                          <span className="font-semibold">{item.start_time}</span>
                        )}
                        {item.end_time && (
                          <span className="text-gray-500">– {item.end_time}</span>
                        )}
                      </div>
                      {routeToHere && (
                        <div className="mt-2 pt-2 border-t border-[#0F2A33]/10 text-xs tabular-nums">
                          <span className="font-bold">↗ Từ điểm trước:</span>{" "}
                          {formatDistance(routeToHere.distance)} •{" "}
                          {formatDuration(routeToHere.duration)}
                        </div>
                      )}
                      <a
                        href={
                          googleMapsNavigationHref(
                            item.google_maps_url,
                            item.latitude,
                            item.longitude
                          )!
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "6px",
                          marginTop: "8px",
                          padding: "6px 0",
                          background: "#0E7490",
                          color: "#fff",
                          borderRadius: "0.75rem",
                          fontWeight: 600,
                          fontSize: "12px",
                          textDecoration: "none",
                          cursor: "pointer",
                          boxShadow: "0 6px 16px -6px rgba(14,116,144,0.6)",
                        }}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>
                        Chỉ đường
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {routes.map((route, i) => {
            const style = getSegmentStyle(itemStatuses[i], itemStatuses[i + 1]);
            const midIdx = Math.floor(route.geometry.length / 2);
            const midPoint = route.geometry[midIdx];
            const isEstimate = route.isFallback === true;

            return (
              <Fragment key={`route-${i}`}>
                <Polyline
                  positions={route.geometry}
                  pathOptions={{
                    color: style.color,
                    weight: isEstimate ? 3 : 4,
                    opacity: isEstimate ? style.opacity * 0.75 : style.opacity,
                    dashArray: isEstimate ? "10, 10" : undefined,
                  }}
                />
                <RouteLabelMarker
                  position={midPoint}
                  distance={route.distance}
                  duration={route.duration}
                  color={style.color}
                />
              </Fragment>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
