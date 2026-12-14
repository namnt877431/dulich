import { NextResponse } from "next/server";
import { vietmapApiKey, vietmapAutocomplete } from "@/lib/services/vietmap";

const NOMINATIM_MS = 8_000;
const GOOGLE_MS = 8_000;
const MAX_RESULTS = 8;

/** Kết quả có tọa độ (Google/OSM). */
export type GeocodeSearchHit = {
  lat: number;
  lon: number;
  displayName: string;
};

/** Gợi ý Vietmap: chưa có tọa độ — client gọi /api/place-detail?refid= khi chọn. */
export type GeocodeSuggestionHit = {
  refId: string;
  name: string;
  address: string;
  displayName: string;
};

/**
 * Thứ tự: Vietmap Autocomplete (VIETMAP_API_KEY) → Google Places → OSM.
 *
 * Google Places Text Search nếu có key (kết quả gần Google Maps).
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

function parseFocus(sp: URLSearchParams): { lat: number; lng: number } | undefined {
  const lat = parseFloat(sp.get("lat") ?? "");
  const lng = parseFloat(sp.get("lng") ?? "");
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return undefined;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  return { lat, lng };
}

export async function GET(req: Request) {
  try {
    const sp = new URL(req.url).searchParams;
    const q = sp.get("q")?.trim() ?? "";
    if (q.length < 2) {
      return NextResponse.json({
        results: [] as GeocodeSearchHit[],
        source: "none" as const,
      });
    }
    if (q.length > 400) {
      return NextResponse.json({ error: "Query quá dài" }, { status: 400 });
    }

    if (vietmapApiKey()) {
      const vmHits = await vietmapAutocomplete(q, {
        focus: parseFocus(sp),
        signal: req.signal,
      });
      if (vmHits.length > 0) {
        return NextResponse.json({
          results: vmHits.slice(0, MAX_RESULTS) as GeocodeSuggestionHit[],
          source: "vietmap" as const,
        });
      }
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
      ...(osmHits.length === 0 && (googleServerKey() || vietmapApiKey())
        ? {
            hint: "Không tìm thấy kết quả. Kiểm tra API key / quota (Vietmap/Google).",
          }
        : {}),
    });
  } catch {
    return NextResponse.json({ error: "Lỗi tìm kiếm" }, { status: 500 });
  }
}
