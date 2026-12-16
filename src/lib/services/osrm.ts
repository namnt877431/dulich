export interface RouteSegment {
  from: [number, number];
  to: [number, number];
  distance: number;
  duration: number;
  geometry: [number, number][];
  /** True when OSRM failed and distance/time are rough estimates along a straight line. */
  isFallback?: boolean;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  }
  return `${Math.round(meters)} m`;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) {
    return m > 0 ? `${h}h${m}p` : `${h}h`;
  }
  return `${m} phút`;
}

export { formatDistance, formatDuration };

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Ước lượng theo đường chim bay: hiện ngay trong lúc chờ, hoặc khi dịch vụ chỉ đường lỗi. */
export function estimateRoute(
  from: [number, number],
  to: [number, number]
): RouteSegment {
  const distance = haversineMeters(from[0], from[1], to[0], to[1]);
  const roadFactor = 1.35;
  const estDistance = distance * roadFactor;
  const speedMs = 11.11;
  const duration = Math.max(60, Math.round(estDistance / speedMs));

  const steps = 12;
  const geometry: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    geometry.push([
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
    ]);
  }

  return {
    from,
    to,
    distance: estDistance,
    duration,
    geometry,
    isFallback: true,
  };
}

function osrmResponseToSegment(
  data: {
    routes?: Array<{
      distance: number;
      duration: number;
      geometry?: { coordinates?: [number, number][] };
    }>;
  },
  from: [number, number],
  to: [number, number]
): RouteSegment | null {
  if (data.routes?.[0] == null) return null;
  const route = data.routes[0];
  const raw = route.geometry?.coordinates;
  if (!raw?.length) return null;
  const coords: [number, number][] = raw.map(
    (c) => [c[1], c[0]] as [number, number]
  );
  return {
    from,
    to,
    distance: route.distance,
    duration: route.duration,
    geometry: coords,
  };
}

// Tuyến đường không đổi trong một phiên: nhớ lại để chuyển tab không phải tính lại.
const routeCache = new Map<string, RouteSegment>();
const inFlight = new Map<string, Promise<RouteSegment>>();
const cacheKey = (from: [number, number], to: [number, number]) => `${from}|${to}`;

export function cachedRoute(
  from: [number, number],
  to: [number, number]
): RouteSegment | undefined {
  return routeCache.get(cacheKey(from, to));
}

export function fetchRoute(
  from: [number, number],
  to: [number, number]
): Promise<RouteSegment> {
  const key = cacheKey(from, to);
  const hit = routeCache.get(key);
  if (hit) return Promise.resolve(hit);
  const running = inFlight.get(key);
  if (running) return running;
  const job = requestRoute(from, to)
    .then((route) => {
      // Đường chim bay chỉ là tạm khi lỗi mạng, lần sau phải thử lại
      if (!route.isFallback) routeCache.set(key, route);
      return route;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, job);
  return job;
}

async function requestRoute(
  from: [number, number],
  to: [number, number]
): Promise<RouteSegment> {
  const [fromLat, fromLng] = from;
  const [toLat, toLng] = to;

  const params = new URLSearchParams({
    fromLat: String(fromLat),
    fromLng: String(fromLng),
    toLat: String(toLat),
    toLng: String(toLng),
  });

  try {
    const res = await fetch(`/api/osrm?${params.toString()}`);

    if (res.ok) {
      const data = await res.json();
      const segment = osrmResponseToSegment(data, from, to);
      if (segment) return segment;
    }
  } catch {
    // network / abort
  }

  return estimateRoute(from, to);
}
