import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DEFAULT_BASES = [
  "https://router.project-osrm.org/route/v1/driving",
  "https://routing.openstreetmap.de/routed-car/route/v1/driving",
] as const;

function parseCoord(v: string | null): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function fetchFromBase(
  base: string,
  coordPath: string,
  ms: number
): Promise<Response | null> {
  const url = `${base}/${coordPath}?overview=full&geometries=geojson`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "DuLichZiZu/1.0 (itinerary routing proxy)",
      },
      cache: "no-store",
    });
    return res;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Proxies OSRM route requests so the browser does not hit public OSRM directly
 * (often blocked or slow from some networks). Set OSRM_ROUTE_BASE to override
 * the first backend (e.g. your own OSRM instance).
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const fromLat = parseCoord(sp.get("fromLat"));
  const fromLng = parseCoord(sp.get("fromLng"));
  const toLat = parseCoord(sp.get("toLat"));
  const toLng = parseCoord(sp.get("toLng"));

  if (
    fromLat == null ||
    fromLng == null ||
    toLat == null ||
    toLng == null
  ) {
    return NextResponse.json(
      { error: "Invalid or missing fromLat, fromLng, toLat, toLng" },
      { status: 400 }
    );
  }

  const coordPath = `${fromLng},${fromLat};${toLng},${toLat}`;
  const custom = process.env.OSRM_ROUTE_BASE?.trim();
  const bases = custom
    ? [custom, ...DEFAULT_BASES.filter((b) => b !== custom)]
    : [...DEFAULT_BASES];

  const timeoutMs = Math.min(
    Math.max(Number(process.env.OSRM_FETCH_TIMEOUT_MS) || 10000, 3000),
    30000
  );

  for (const base of bases) {
    const res = await fetchFromBase(base, coordPath, timeoutMs);
    if (!res?.ok) continue;
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      continue;
    }
    const d = data as { code?: string; routes?: unknown[] };
    if (d.code === "Ok" && Array.isArray(d.routes) && d.routes.length > 0) {
      return NextResponse.json(data, {
        headers: { "Cache-Control": "private, max-age=604800" },
      });
    }
  }

  return NextResponse.json(
    { error: "All routing backends failed or returned no route" },
    { status: 503 }
  );
}
