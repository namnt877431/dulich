/**
 * VIETMAP Maps API (server only).
 * Biến môi trường: VIETMAP_API_KEY — không có thì mọi hàm trả rỗng/null,
 * nơi gọi tự dự phòng sang OSM/Nominatim.
 *
 * Luồng: Autocomplete v4 (danh sách, KHÔNG có tọa độ) → người dùng chọn →
 * Place v4 với refid → lat/lng. Mỗi lần gọi tính 1 transaction.
 * Docs: https://maps.vietmap.vn/docs/map-api/autocomplete-version/autocomplete-v4/
 */

const AUTOCOMPLETE_URL = "https://maps.vietmap.vn/api/autocomplete/v4";
const PLACE_URL = "https://maps.vietmap.vn/api/place/v4";
const DEFAULT_TIMEOUT_MS = 6_000;

const CACHE_MAX = 500;
const AUTOCOMPLETE_TTL_MS = 6 * 60 * 60 * 1000;
const PLACE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type VietmapSuggestion = {
  refId: string;
  name: string;
  address: string;
  displayName: string;
};

export type VietmapPlace = {
  lat: number;
  lng: number;
  name: string;
  displayName: string;
};

export function vietmapApiKey(): string | null {
  return process.env.VIETMAP_API_KEY?.trim() || null;
}

/** LRU đơn giản trong bộ nhớ process — đủ để tiết kiệm transaction. */
class TtlLru<V> {
  private map = new Map<string, { v: V; exp: number }>();
  constructor(private max: number, private ttlMs: number) {}
  get(k: string): V | undefined {
    const e = this.map.get(k);
    if (!e) return undefined;
    if (e.exp < Date.now()) {
      this.map.delete(k);
      return undefined;
    }
    this.map.delete(k);
    this.map.set(k, e);
    return e.v;
  }
  set(k: string, v: V) {
    this.map.delete(k);
    this.map.set(k, { v, exp: Date.now() + this.ttlMs });
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }
}

const autocompleteCache = new TtlLru<VietmapSuggestion[]>(
  CACHE_MAX,
  AUTOCOMPLETE_TTL_MS
);
const placeCache = new TtlLru<VietmapPlace>(CACHE_MAX, PLACE_TTL_MS);

function logWarn(...args: unknown[]) {
  if (process.env.NODE_ENV === "development") {
    console.warn("[vietmap]", ...args);
  }
}

function withTimeout(signal: AbortSignal | undefined, ms: number) {
  const t = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, t]) : t;
}

type RawAutocomplete = {
  ref_id?: string;
  name?: string;
  address?: string;
  display?: string;
};

export async function vietmapAutocomplete(
  text: string,
  opts: {
    focus?: { lat: number; lng: number };
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {}
): Promise<VietmapSuggestion[]> {
  const key = vietmapApiKey();
  const q = text.trim();
  if (!key || q.length < 2) return [];

  const focus =
    opts.focus &&
    Number.isFinite(opts.focus.lat) &&
    Number.isFinite(opts.focus.lng)
      ? `${opts.focus.lat.toFixed(3)},${opts.focus.lng.toFixed(3)}`
      : "";
  const cacheKey = `${q.toLowerCase()}|${focus}`;
  const cached = autocompleteCache.get(cacheKey);
  if (cached) return cached;

  const url = new URL(AUTOCOMPLETE_URL);
  url.searchParams.set("apikey", key);
  url.searchParams.set("text", q);
  url.searchParams.set("display_type", "1");
  if (focus) url.searchParams.set("focus", focus);

  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: withTimeout(opts.signal, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    if (!res.ok) {
      logWarn("autocomplete HTTP", res.status, await res.text().catch(() => ""));
      return [];
    }
    const data = (await res.json()) as unknown;
    if (!Array.isArray(data)) return [];

    const out: VietmapSuggestion[] = [];
    for (const r of data as RawAutocomplete[]) {
      const refId = r.ref_id?.trim();
      const displayName = r.display?.trim();
      if (!refId || !displayName) continue;
      out.push({
        refId,
        name: r.name?.trim() ?? "",
        address: r.address?.trim() ?? "",
        displayName,
      });
    }
    autocompleteCache.set(cacheKey, out);
    return out;
  } catch (err) {
    logWarn("autocomplete error", err);
    return [];
  }
}

export async function vietmapPlace(
  refId: string,
  opts: { signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<VietmapPlace | null> {
  const key = vietmapApiKey();
  const id = refId.trim();
  if (!key || !id) return null;

  const cached = placeCache.get(id);
  if (cached) return cached;

  const url = new URL(PLACE_URL);
  url.searchParams.set("apikey", key);
  url.searchParams.set("refid", id);

  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: withTimeout(opts.signal, opts.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    if (!res.ok) {
      logWarn("place HTTP", res.status, await res.text().catch(() => ""));
      return null;
    }
    const r = (await res.json()) as {
      lat?: number;
      lng?: number;
      name?: string;
      display?: string;
    };
    const lat = Number(r.lat);
    const lng = Number(r.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      return null;
    }
    const place: VietmapPlace = {
      lat,
      lng,
      name: r.name?.trim() ?? "",
      displayName: r.display?.trim() ?? "",
    };
    placeCache.set(id, place);
    return place;
  } catch (err) {
    logWarn("place error", err);
    return null;
  }
}

/** Tìm 1 địa điểm từ chuỗi tên + địa chỉ (vd. q= của link share Google Maps). */
export async function vietmapGeocodeText(
  text: string,
  opts: { signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<VietmapPlace | null> {
  const hits = await vietmapAutocomplete(text, opts);
  if (hits.length === 0) return null;
  return vietmapPlace(hits[0].refId, opts);
}
