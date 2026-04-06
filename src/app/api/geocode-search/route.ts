import { NextResponse } from "next/server";

const NOMINATIM_MS = 8_000;
const GOOGLE_MS = 8_000;
const MAX_RESULTS = 8;

export type GeocodeSearchHit = {
  lat: number;
  lon: number;
  displayName: string;
};

/**
 * Ưu tiên Google Places Text Search nếu có key (kết quả gần Google Maps).
 * Biến môi trường (chỉ server): GOOGLE_MAPS_API_KEY hoặc GOOGLE_PLACES_API_KEY
 * — bật "Places API" + billing trên Google Cloud, hạn chế key theo IP/server.
 * Không có key hoặc Google trả rỗng → Nominatim/OSM.
 */
function googleServerKey(): string | null {
  const k =
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.GOOGLE_PLACES_API_KEY?.trim();
  return k || null;
}

async function searchGooglePlacesText(q: string): Promise<GeocodeSearchHit[]> {
  const key = googleServerKey();
  if (!key) return [];

  const url = new URL(
    "https://maps.googleapis.com/maps/api/place/textsearch/json"
  );
  url.searchParams.set("query", q);
  url.searchParams.set("key", key);
  url.searchParams.set("language", "vi");

  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(GOOGLE_MS),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    status: string;
    error_message?: string;
    results?: Array<{
      name?: string;
      formatted_address?: string;
      geometry?: { location?: { lat: number; lng: number } };
    }>;
  };

  if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[geocode-search] Google Places:",
        data.status,
        data.error_message ?? ""
      );
    }
    return [];
  }

  const out: GeocodeSearchHit[] = [];
  for (const r of data.results ?? []) {
    const lat = r.geometry?.location?.lat;
    const lng = r.geometry?.location?.lng;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const name = r.name?.trim();
    const addr = r.formatted_address?.trim();
    const displayName = [name, addr].filter(Boolean).join(" — ") || addr || "";
    if (!displayName) continue;
    out.push({ lat, lon: lng, displayName });
    if (out.length >= MAX_RESULTS) break;
  }
  return out;
}

async function searchNominatim(q: string): Promise<GeocodeSearchHit[]> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=" +
    MAX_RESULTS +
    "&q=" +
    encodeURIComponent(q);

  const res = await fetch(url, {
    signal: AbortSignal.timeout(NOMINATIM_MS),
    headers: {
      "User-Agent": "DuLichZiZu/1.0 (itinerary; geocode search)",
      accept: "application/json",
      "Accept-Language": "vi,en",
    },
  });

  if (!res.ok) return [];

  const arr = (await res.json()) as Array<{
    lat?: string;
    lon?: string;
    display_name?: string;
  }>;

  const results: GeocodeSearchHit[] = [];
  for (const row of arr) {
    const lat = parseFloat(row.lat ?? "");
    const lon = parseFloat(row.lon ?? "");
    const displayName = row.display_name?.trim();
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      !displayName ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      continue;
    }
    results.push({ lat, lon, displayName });
  }
  return results;
}

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
    if (q.length < 2) {
      return NextResponse.json({
        results: [] as GeocodeSearchHit[],
        source: "none" as const,
      });
    }
    if (q.length > 400) {
      return NextResponse.json({ error: "Query quá dài" }, { status: 400 });
    }

    const googleHits = await searchGooglePlacesText(q);
    if (googleHits.length > 0) {
      return NextResponse.json({
        results: googleHits,
        source: "google" as const,
      });
    }

    const osmHits = await searchNominatim(q);
    return NextResponse.json({
      results: osmHits,
      source: "nominatim" as const,
      ...(osmHits.length === 0 && googleServerKey()
        ? {
            hint: "Google và OSM đều không có kết quả. Kiểm tra Places API / quota.",
          }
        : {}),
    });
  } catch {
    return NextResponse.json({ error: "Lỗi tìm kiếm" }, { status: 500 });
  }
}
