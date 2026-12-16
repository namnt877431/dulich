export type ParsedGoogleMaps = {
  latitude: string;
  longitude: string;
  placeName: string | null;
};

/** Cả chuỗi phải là tọa độ: "Bé Ni 2, 228 Võ Nguyên Giáp" là tên quán và số nhà, không phải (2, 228). */
const COORD_PAIR_REGEX =
  /^\s*(?:loc:)?\s*(-?\d{1,2}(?:\.\d+)?)(?:\s*,\s*|\s+)(-?\d{1,3}(?:\.\d+)?)\s*(?:\(.*\))?\s*$/;

/** True when the whole string looks like "lat,lng" (not a street address with stray numbers). */
export function isLikelyLatLngPair(text: string): boolean {
  const t = text.trim().replace(/\s+/g, "");
  const m = t.match(/^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return false;
  const lat = parseFloat(m[1]);
  const lng = parseFloat(m[2]);
  return (
    !Number.isNaN(lat) &&
    !Number.isNaN(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

const MAPS_URL_IN_TEXT_REGEX =
  /(?:https?:\/\/)?(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.|maps\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s<>"']*/i;

/**
 * App điện thoại hay chia sẻ cả đoạn "Tên quán\nĐịa chỉ\nhttps://maps.app.goo.gl/…"
 * → tách riêng URL Google Maps. Trả null nếu không có.
 */
export function extractGoogleMapsUrlFromText(raw: string): string | null {
  const m = raw.match(MAPS_URL_IN_TEXT_REGEX);
  if (!m) return null;
  return m[0].replace(/[).,;!?]+$/, "");
}

export function normalizeGoogleMapsInput(raw: string): string {
  let t = raw.trim();
  if (!t) return t;
  if (/\s/.test(t)) {
    const found = extractGoogleMapsUrlFromText(t);
    if (found) t = found;
  }
  if (!/^https?:\/\//i.test(t)) return `https://${t}`;
  return t;
}

/** Any Google Maps share / short link worth resolving on the server. */
export function isGoogleMapsRelatedUrl(input: string): boolean {
  const url = normalizeGoogleMapsInput(input);
  try {
    const u = new URL(url);
    const h = u.hostname.toLowerCase();
    if (h === "maps.app.goo.gl" || h === "goo.gl") return true;
    if (
      h === "maps.google.com" ||
      h === "www.google.com" ||
      h.endsWith(".google.com")
    ) {
      if (u.pathname.includes("/maps")) return true;
      if (u.searchParams.has("q") || u.searchParams.has("query")) return true;
    }
    return false;
  } catch {
    const s = input.toLowerCase();
    return (
      s.includes("maps.app.goo.gl") ||
      s.includes("goo.gl/maps") ||
      s.includes("google.com/maps") ||
      s.includes("maps.google.com")
    );
  }
}

/** Câu chỉ còn hành chính (phường/xã…) không chứa tên quán → Nominatim hay trả POI "nổi" sai. */
function nominatimCandidateHintsVenueHead(
  head: string,
  candidate: string
): boolean {
  const hn = head.trim().toLowerCase();
  const cn = candidate.trim().toLowerCase();
  if (hn.length >= 2 && cn.includes(hn)) return true;
  const tokens = hn
    .split(/\s+/)
    .map((t) => t.replace(/[\d./+_-]/g, ""))
    .filter((t) => t.length >= 3);
  if (tokens.length === 0) return true;
  return tokens.some((t) => cn.includes(t));
}

/**
 * Chuỗi tìm kiếm cho Nominatim từ URL Maps đã resolve.
 * Ưu tiên slug /place/, rồi tên ngắn / tên + thành phố.
 */
export function nominatimQueryCandidatesFromMapsUrl(input: string): string[] {
  const url = normalizeGoogleMapsInput(input);
  const out: string[] = [];
  const seen = new Set<string>();
  let venueHeadForTailQueries = "";

  const push = (s: string, requireVenueHint?: boolean) => {
    const t = s.trim().replace(/\s+/g, " ");
    if (t.length < 2) return;
    const k = t.toLowerCase();
    if (seen.has(k)) return;
    if (requireVenueHint) {
      if (
        venueHeadForTailQueries &&
        !nominatimCandidateHintsVenueHead(venueHeadForTailQueries, t)
      ) {
        return;
      }
    }
    seen.add(k);
    out.push(t);
  };

  try {
    const u = new URL(url);
    const pm = u.pathname.match(/\/place\/([^/@]+)/);
    if (pm?.[1]) {
      try {
        push(decodeURIComponent(pm[1].replace(/\+/g, " ")));
      } catch {
        push(pm[1].replace(/\+/g, " "));
      }
    }
  } catch {
    // ignore
  }

  const qText = extractTextSearchQueryFromMapsUrl(url);
  if (!qText) return out;

  const cleaned = qText.trim().replace(/\s+/g, " ");
  const parts = cleaned
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const head = parts[0];
  if (!head) return out;

  venueHeadForTailQueries = head;

  const headMain = head.split("/")[0]?.trim() ?? head;
  if (headMain.length >= 3 && headMain !== head) {
    push(headMain);
  }

  for (const p of parts) {
    const sub = p.match(/\s*-\s*(.+)$/);
    const afterDash = sub?.[1]?.trim();
    if (afterDash && afterDash.length >= 2) {
      push(`${head}, ${afterDash}`);
    }
  }

  push(head);

  if (parts.length >= 2) {
    push(`${head}, ${parts[1]}`);
    push(`${head}, ${parts[parts.length - 1]}`);
  }
  if (parts.length >= 3) {
    push(
      `${head}, ${parts[parts.length - 2]}, ${parts[parts.length - 1]}`
    );
    push(parts.slice(-3).join(", "), true);
  }
  if (parts.length >= 2) {
    push(parts.slice(-2).join(", "), true);
  }

  push(cleaned);

  return out;
}

/** Decoded q= / query= text suitable for geocoding (not a bare lat,lng pair). */
export function extractTextSearchQueryFromMapsUrl(
  input: string
): string | null {
  try {
    const url = normalizeGoogleMapsInput(input);
    const parsed = new URL(url);
    const q =
      parsed.searchParams.get("q") || parsed.searchParams.get("query");
    if (!q) return null;
    let decoded: string;
    try {
      decoded = decodeURIComponent(q.replace(/\+/g, " "));
    } catch {
      decoded = q.replace(/\+/g, " ");
    }
    const trimmed = decoded.trim();
    if (!trimmed || isLikelyLatLngPair(trimmed)) return null;
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Bóc q=/query= trong body HTML (link preview, data-url, script…).
 */
export function extractTextSearchQueryFromMapsHtml(
  html: string
): string | null {
  if (!html || html.length < 32) return null;

  const normalized = html
    .replace(/&amp;/gi, "&")
    .replace(/&#38;/g, "&")
    .replace(/&quot;/gi, '"');

  const candidates: string[] = [];

  const paramRe = /[?&](?:q|query)=([^&]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = paramRe.exec(normalized)) !== null) {
    let raw = m[1].replace(/^["']|["']$/g, "");
    try {
      raw = decodeURIComponent(raw.replace(/\+/g, " "));
    } catch {
      raw = raw.replace(/\+/g, " ");
    }
    const t = raw.trim();
    if (t && !isLikelyLatLngPair(t)) candidates.push(t);
  }

  const urlInHtml =
    /https?:\/\/[^\s"'<>]+(?:google\.com\/maps|maps\.google\.com)[^\s"'<>]*/gi;
  let um: RegExpExecArray | null;
  while ((um = urlInHtml.exec(normalized)) !== null) {
    const hit = extractTextSearchQueryFromMapsUrl(um[0]);
    if (hit) candidates.push(hit);
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.length - a.length);
  return candidates[0];
}

/** Giữ dấu "-" trong tên (vd. Xuân Hương - Đà Lạt), chỉ bỏ đuôi Google Maps. */
export function extractCleanPlaceTitleFromMapsHtml(
  html: string
): string | null {
  // Thử <title> trước
  const raw = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1];
  if (raw) {
    const t = raw
      .replace(/\s*-\s*Google\s+Maps\s*$/i, "")
      .replace(/&amp;/gi, "&")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/gi, '"')
      .trim();
    if (t && t.toLowerCase() !== "google maps") return t;
  }

  // Fallback: og:title meta
  const og = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
  )?.[1];
  if (og) {
    const t = og
      .replace(/\s*-\s*Google\s+Maps\s*$/i, "")
      .replace(/&amp;/gi, "&")
      .trim();
    if (t && t.toLowerCase() !== "google maps") return t;
  }

  return null;
}

/**
 * Waterfall Smart Geocoding: q từ HTML → q từ URL → title → bridge.
 */
export function nominatimWaterfallQueryCandidates(
  resolvedMapsUrl: string,
  html?: string | null
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  const add = (s: string | null | undefined) => {
    const t = s?.trim().replace(/\s+/g, " ");
    if (!t || t.length < 2) return;
    const k = t.toLowerCase();
    if (seen.has(k)) return;
    seen.add(k);
    out.push(t);
  };

  const htmlQ = html ? extractTextSearchQueryFromMapsHtml(html) : null;
  const urlQ = extractTextSearchQueryFromMapsUrl(resolvedMapsUrl);

  if (htmlQ) add(htmlQ);
  if (urlQ && urlQ.toLowerCase() !== htmlQ?.toLowerCase()) add(urlQ);

  const titleQ = html ? extractCleanPlaceTitleFromMapsHtml(html) : null;
  if (titleQ && !isLikelyLatLngPair(titleQ)) {
    if (
      titleQ.toLowerCase() !== htmlQ?.toLowerCase() &&
      titleQ.toLowerCase() !== urlQ?.toLowerCase()
    ) {
      add(titleQ);
    }
  }

  for (const k of nominatimQueryCandidatesFromMapsUrl(resolvedMapsUrl)) {
    add(k);
  }

  return out;
}

/**
 * Chuỗi pb/URL Maps: !3d lat + !4d hoặc !2d lng.
 * Decode %21 → ! trước khi match.
 */
export function extractLatLngFromMapsDataBlob(full: string): {
  latitude: string;
  longitude: string;
} | null {
  const blob = full.replace(/%21/gi, "!");

  // !3d<lat>!4d<lng>
  const m1 = blob.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (m1) return { latitude: m1[1], longitude: m1[2] };

  // !3d<lat>!2d<lng> (HTML mới)
  const m1b = blob.match(/!3d(-?\d+(?:\.\d+)?)!2d(-?\d+(?:\.\d+)?)/);
  if (m1b) return { latitude: m1b[1], longitude: m1b[2] };

  // !4d<lng>!3d<lat>
  const m2 = blob.match(/!4d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);
  if (m2) return { latitude: m2[2], longitude: m2[1] };

  // !2d<lng>!3d<lat>
  const m2b = blob.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);
  if (m2b) return { latitude: m2b[2], longitude: m2b[1] };

  return null;
}

function extractPlaceName(url: string): string | null {
  const placeMatch = url.match(/\/place\/([^/@?]+)/);
  if (placeMatch) {
    try {
      return decodeURIComponent(placeMatch[1].replace(/\+/g, " "));
    } catch {
      return placeMatch[1].replace(/\+/g, " ");
    }
  }

  try {
    const parsed = new URL(url);
    const q =
      parsed.searchParams.get("q") || parsed.searchParams.get("query");
    if (q) {
      let decoded: string;
      try {
        decoded = decodeURIComponent(q.replace(/\+/g, " "));
      } catch {
        decoded = q.replace(/\+/g, " ");
      }
      if (decoded && !isLikelyLatLngPair(decoded)) return decoded;
    }
  } catch {
    // ignore malformed URL
  }

  return null;
}

function parseCoordPair(value: string | null) {
  if (!value) return null;
  const m = value.match(COORD_PAIR_REGEX);
  if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) return null;
  return { latitude: m[1], longitude: m[2] };
}

/**
 * Link mở Google Maps khi đã có URL chia sẻ; không thì dùng tọa độ (chỉ đường đến điểm).
 */
export function googleMapsNavigationHref(
  googleMapsUrl: string | null | undefined,
  latitude: number | null | undefined,
  longitude: number | null | undefined
): string | null {
  const raw = googleMapsUrl?.trim();
  if (raw) {
    return normalizeGoogleMapsInput(raw);
  }
  if (
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
  }
  return null;
}

export function parseGoogleMapsUrl(input: string): ParsedGoogleMaps | null {
  const url = normalizeGoogleMapsInput(input?.trim() ?? "");
  if (!url) return null;

  const placeName = extractPlaceName(url);

  // Ưu tiên !3d/!4d trong URL (kể cả fragment #)
  const fullWithHash = url;
  const dataCoords = extractLatLngFromMapsDataBlob(fullWithHash);
  if (dataCoords) {
    return { ...dataCoords, placeName };
  }

  try {
    const parsed = new URL(url);

    // @lat,lng trong pathname
    const atMatch = parsed.pathname.match(
      /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/
    );
    if (atMatch) {
      return {
        latitude: atMatch[1],
        longitude: atMatch[2],
        placeName,
      };
    }

    // query params: q, ll, sll, destination, center
    const queryCandidates = [
      parsed.searchParams.get("q"),
      parsed.searchParams.get("query"),
      parsed.searchParams.get("ll"),
      parsed.searchParams.get("sll"),
      parsed.searchParams.get("destination"),
      parsed.searchParams.get("center"),
    ];

    for (const candidate of queryCandidates) {
      const coords = parseCoordPair(candidate);
      if (coords) return { ...coords, placeName };
    }
  } catch {
    // Regex fallback
    const atMatch = url.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (atMatch) {
      return {
        latitude: atMatch[1],
        longitude: atMatch[2],
        placeName,
      };
    }
  }

  return null;
}