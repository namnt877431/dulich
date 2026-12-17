import { NextResponse } from "next/server";
import {
  extractCleanPlaceTitleFromMapsHtml,
  extractLatLngFromMapsDataBlob,
  extractTextSearchQueryFromMapsUrl,
  nominatimWaterfallQueryCandidates,
  normalizeGoogleMapsInput,
  parseGoogleMapsUrl,
} from "@/lib/utils/google-maps";
import { findSharedPlace } from "@/lib/services/shared-place";
import { approxLatLngFromMapsUrl } from "@/lib/utils/maps-feature-id";

const GOOGLE_PAGE_FETCH_MS = 20_000;
const NOMINATIM_FETCH_MS = 8_000;
const GEOCODE_MAX_TRIES_RESOLVER = 2;
const GEOCODE_MAX_TRIES_NOMINATIM_BRIDGE = 12;
/** jsonv2 importance thấp → gợi ý UI xác nhận */
const NOMINATIM_LOW_IMPORTANCE_THRESHOLD = 0.5;
/** HTML đôi khi nhúng sai điểm; tin Nominatim từ q= nếu lệch xa (km). */
const GEOCODE_HTML_RECONCILE_KM = 35;
/** Tọa độ từ URL/HTML hoặc Vietmap (theo q=) — không Nominatim (đoán). */
const STRICT_FAST_TOTAL_MS = 10_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function noDiacritics(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const browserLikeHeaders = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
} as const;

function isShortMapsLink(href: string): boolean {
  try {
    const h = new URL(href).hostname.toLowerCase();
    return h === "maps.app.goo.gl" || h === "goo.gl";
  } catch {
    return false;
  }
}

function needsGooglePageFetch(normalizedUrl: string): boolean {
  try {
    const u = new URL(normalizedUrl);
    const host = u.hostname.toLowerCase();
    if (host === "maps.app.goo.gl" || host === "goo.gl") return true;
    const path = u.pathname.toLowerCase();
    if (path.includes("/g/") || path.includes("/share")) return true;
    const isMapsWebHost =
      host === "maps.google.com" ||
      (host === "www.google.com" && path.includes("/maps"));
    if (
      isMapsWebHost &&
      (path.includes("/maps") ||
        u.searchParams.has("q") ||
        u.searchParams.has("query") ||
        u.searchParams.has("ftid"))
    ) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function placeSlugFromMapsPath(input: string): string | null {
  try {
    const u = new URL(normalizeGoogleMapsInput(input));
    const m = u.pathname.match(/\/place\/([^/@]+)/);
    if (!m?.[1]) return null;
    try {
      return decodeURIComponent(m[1].replace(/\+/g, " ")).trim() || null;
    } catch {
      return m[1].replace(/\+/g, " ").trim() || null;
    }
  } catch {
    return null;
  }
}

// ─── URL expansion ────────────────────────────────────────────────────────────

/**
 * Theo dõi redirect đến URL cuối.
 *
 * - Short links (maps.app.goo.gl, goo.gl): dùng GET vì Google KHÔNG hỗ trợ HEAD
 *   và sẽ không trả Location header đúng → resolvedUrl bị kẹt ở URL gốc.
 * - Các host khác: thử HEAD trước cho nhẹ, fallback GET nếu không có Location.
 */
async function expandUrlFollowingRedirects(
  startUrl: string,
  signal?: AbortSignal
): Promise<string> {
  let current = startUrl;

  for (let hop = 0; hop < 15; hop++) {
    if (signal?.aborted) return current;
    const useGet = isShortMapsLink(current);

    try {
      const res = await fetch(current, {
        method: useGet ? "GET" : "HEAD",
        redirect: "manual",
        signal: signal ?? AbortSignal.timeout(8_000),
        headers: browserLikeHeaders,
      });

      const loc = res.headers.get("Location");

      if (res.status >= 300 && res.status < 400 && loc) {
        await res.body?.cancel().catch(() => {});
        current = new URL(loc, current).href;
        continue;
      }

      // GET 200: Google đã serve trang → lấy final URL từ response.url (fetch theo redirect)
      if (useGet && res.status === 200) {
        // Đọc HTML để tìm canonical nếu có (hữu ích khi response.url vẫn là short link)
        const html = await res.text().catch(() => "");
        const canonical = html.match(
          /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i
        )?.[1];
        if (canonical && canonical.includes("google.com/maps")) {
          return canonical;
        }
        // response.url là final URL sau tất cả redirect
        return current;
      }

      await res.body?.cancel().catch(() => {});
      return current;
    } catch {
      // Network/timeout error → trả URL hiện tại
      return current;
    }
  }

  return current;
}

type StrictFastOk = {
  ok: true;
  latitude: string;
  longitude: string;
  placeName: string | null;
  resolvedUrl: string;
  source: "url" | "html" | "vietmap";
  /** Vị trí có thể lệch, cần người dùng nhìn lại trên bản đồ */
  approximate?: boolean;
};

type StrictFastFail = {
  ok: false;
  resolvedUrl?: string;
  /** Không có vị trí nhưng vẫn đọc được tên */
  placeName?: string | null;
  reason: "timeout" | "no_direct_coords" | "aborted";
};

/**
 * Chỉ chấp nhận tọa độ có trong URL/Google HTML (parse/!3d!4d/blob…).
 * Không gọi Nominatim. Tối đa ~strictFastTotalMs.
 */
async function resolveStrictFast(
  rawInputUrl: string,
  strictFastTotalMs: number
): Promise<StrictFastOk | StrictFastFail> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), strictFastTotalMs);
  const signal = ctrl.signal;

  try {
    const url = normalizeGoogleMapsInput(rawInputUrl);
    let resolvedUrl = url;

    const direct = parseGoogleMapsUrl(url);
    if (direct) {
      return {
        ok: true,
        latitude: direct.latitude,
        longitude: direct.longitude,
        placeName: direct.placeName,
        resolvedUrl,
        source: "url",
      };
    }

    if (!needsGooglePageFetch(url)) {
      return { ok: false, resolvedUrl: url, reason: "no_direct_coords" };
    }

    resolvedUrl = await expandUrlFollowingRedirects(url, signal);
    if (signal.aborted) return { ok: false, reason: "aborted" };

    let finalData = parseGoogleMapsUrl(resolvedUrl);
    if (finalData) {
      return {
        ok: true,
        latitude: finalData.latitude,
        longitude: finalData.longitude,
        placeName: finalData.placeName,
        resolvedUrl,
        source: "url",
      };
    }

    // Link share từ app điện thoại: chỉ có q= (tên + địa chỉ) + ftid, không tọa độ.
    // Tọa độ nhúng trong HTML khi đó là vị trí theo IP của server → không dùng.
    const textQ = extractTextSearchQueryFromMapsUrl(resolvedUrl);
    if (textQ) {
      const spot = await findSharedPlace(
        textQ,
        approxLatLngFromMapsUrl(resolvedUrl),
        signal
      );
      if (spot) {
        return {
          ok: true,
          latitude: spot.lat.toFixed(6),
          longitude: spot.lng.toFixed(6),
          placeName: textQ.split(",")[0]?.trim() || null,
          resolvedUrl,
          source: "vietmap",
          approximate: spot.approximate,
        };
      }
      return {
        ok: false,
        resolvedUrl,
        placeName: textQ.split(",")[0]?.trim() || null,
        reason: signal.aborted ? "timeout" : "no_direct_coords",
      };
    }

    const fetchStartUrl = isShortMapsLink(url) ? url : resolvedUrl;
    const pageRes = await fetch(fetchStartUrl, {
      method: "GET",
      redirect: "follow",
      signal,
      headers: browserLikeHeaders,
    });

    if (pageRes.url && pageRes.url !== fetchStartUrl) {
      resolvedUrl = pageRes.url;
    }

    const mapsPageHtml = await pageRes.text();
    if (signal.aborted) return { ok: false, reason: "aborted" };

    finalData = parseGoogleMapsUrl(resolvedUrl);
    if (finalData) {
      return {
        ok: true,
        latitude: finalData.latitude,
        longitude: finalData.longitude,
        placeName: finalData.placeName,
        resolvedUrl,
        source: "url",
      };
    }

    const fromHtml = coordsFromMapsHtml(mapsPageHtml);
    if (fromHtml) {
      const lat = parseFloat(fromHtml.latitude);
      const lng = parseFloat(fromHtml.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const placeName =
          fromHtml.placeName ??
          extractCleanPlaceTitleFromMapsHtml(mapsPageHtml);
        return {
          ok: true,
          latitude: fromHtml.latitude,
          longitude: fromHtml.longitude,
          placeName,
          resolvedUrl,
          source: "html",
        };
      }
    }

    return { ok: false, resolvedUrl, reason: "no_direct_coords" };
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "AbortError" || name === "TimeoutError") {
      return { ok: false, reason: "timeout" };
    }
    return { ok: false, reason: "no_direct_coords" };
  } finally {
    clearTimeout(t);
  }
}

// ─── Nominatim ────────────────────────────────────────────────────────────────

async function nominatimSearchOnce(query: string): Promise<{
  latitude: string;
  longitude: string;
  placeName: string;
  importance?: number;
} | null> {
  const cleaned = query.trim().replace(/\s+/g, " ");
  if (!cleaned) return null;

  const endpoint =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" +
    encodeURIComponent(cleaned);

  try {
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(NOMINATIM_FETCH_MS),
      headers: {
        "User-Agent":
          "DuLichZiZu/1.0 (itinerary app; Google Maps link resolver)",
        Accept: "application/json",
      },
    });
    if (!res.ok) return null;

    const arr = (await res.json()) as Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
      importance?: number;
    }>;
    const first = arr?.[0];
    if (first?.lat && first?.lon) {
      return {
        latitude: first.lat,
        longitude: first.lon,
        placeName: first.display_name ?? cleaned,
        importance:
          typeof first.importance === "number" ? first.importance : undefined,
      };
    }
  } catch {
    // timeout hoặc network error
  }

  return null;
}

/** Smart geocoding: waterfall từng keyword → có dấu trước, không dấu sau. */
async function geocodeFromMapsResolvedUrl(
  resolvedMapsUrl: string,
  maxTriesTotal: number,
  htmlForQueries: string | null = null
): Promise<{
  latitude: string;
  longitude: string;
  placeName: string;
  importance?: number;
} | null> {
  const keywords = nominatimWaterfallQueryCandidates(
    resolvedMapsUrl,
    htmlForQueries
  );
  let tries = 0;

  for (const kw of keywords) {
    if (tries >= maxTriesTotal) break;
    const hit = await nominatimSearchOnce(kw);
    tries++;
    if (hit) return hit;

    if (tries >= maxTriesTotal) break;
    const bare = noDiacritics(kw);
    if (bare !== kw) {
      const hit2 = await nominatimSearchOnce(bare);
      tries++;
      if (hit2) return hit2;
    }
  }

  return null;
}

async function geocodeFallback(
  query: string,
  maxTriesTotal = 5
): Promise<{
  latitude: string;
  longitude: string;
  placeName: string;
  importance?: number;
} | null> {
  const cleaned = query.trim().replace(/\s+/g, " ");
  if (!cleaned) return null;

  const parts = cleaned
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const candidates = new Set<string>([
    cleaned,
    noDiacritics(cleaned),
    ...(parts.length > 0 ? [parts[0], noDiacritics(parts[0])] : []),
    ...(parts.length > 1
      ? [
          `${parts[0]}, ${parts[1]}`,
          noDiacritics(`${parts[0]}, ${parts[1]}`),
        ]
      : []),
    ...(parts.length > 0
      ? [
          parts.slice(-2).join(", "),
          noDiacritics(parts.slice(-2).join(", ")),
        ]
      : []),
  ]);

  let tries = 0;
  for (const q of candidates) {
    if (tries++ >= maxTriesTotal) break;
    const hit = await nominatimSearchOnce(q);
    if (hit) {
      return {
        ...hit,
        placeName: hit.placeName ?? parts[0] ?? cleaned,
      };
    }
  }

  return null;
}

// ─── HTML coord extraction ────────────────────────────────────────────────────

/**
 * Ưu tiên waterfall: pb !3d/!2d → [[[lat,lng]]] JSON → staticmap?center=
 */
function coordsFromMapsHtml(html: string): {
  latitude: string;
  longitude: string;
  placeName: string | null;
} | null {
  const placeName = extractCleanPlaceTitleFromMapsHtml(html);

  const blob = extractLatLngFromMapsDataBlob(html);
  if (blob) {
    return { latitude: blob.latitude, longitude: blob.longitude, placeName };
  }

  const jsonCoordsMatch = html.match(/\[\[\[(-?\d+\.\d+),(-?\d+\.\d+)\]/);
  if (jsonCoordsMatch) {
    return {
      latitude: jsonCoordsMatch[1],
      longitude: jsonCoordsMatch[2],
      placeName,
    };
  }

  const staticLoose = html.match(
    /staticmap\?[^"'\s>]*center=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)/i
  );
  if (staticLoose) {
    return {
      latitude: staticLoose[1],
      longitude: staticLoose[2],
      placeName,
    };
  }

  return null;
}

// ─── Reconciliation ───────────────────────────────────────────────────────────

/** HTML đôi khi nhúng sai điểm; tin Nominatim từ q= nếu lệch xa. */
async function reconcileHtmlCoordsWithGeocode(
  htmlCoords: {
    latitude: string;
    longitude: string;
    placeName: string | null;
  },
  resolvedUrl: string,
  htmlForQueries: string | null
): Promise<{
  latitude: string;
  longitude: string;
  placeName: string | null;
  nominatimImportance?: number;
  usedNominatimCoords: boolean;
}> {
  const textQ = extractTextSearchQueryFromMapsUrl(resolvedUrl);
  if (!textQ) {
    return { ...htmlCoords, usedNominatimCoords: false };
  }

  const geo = await geocodeFromMapsResolvedUrl(
    resolvedUrl,
    GEOCODE_MAX_TRIES_NOMINATIM_BRIDGE,
    htmlForQueries
  );
  if (!geo) {
    return { ...htmlCoords, usedNominatimCoords: false };
  }

  const latH = parseFloat(htmlCoords.latitude);
  const lonH = parseFloat(htmlCoords.longitude);
  const latG = parseFloat(geo.latitude);
  const lonG = parseFloat(geo.longitude);

  if (
    !Number.isFinite(latH) ||
    !Number.isFinite(lonH) ||
    !Number.isFinite(latG) ||
    !Number.isFinite(lonG)
  ) {
    return { ...htmlCoords, usedNominatimCoords: false };
  }

  if (haversineKm(latH, lonH, latG, lonG) <= GEOCODE_HTML_RECONCILE_KM) {
    return { ...htmlCoords, usedNominatimCoords: false };
  }

  return {
    latitude: geo.latitude,
    longitude: geo.longitude,
    placeName: geo.placeName ?? textQ,
    nominatimImportance: geo.importance,
    usedNominatimCoords: true,
  };
}

// ─── POST handler ─────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawUrl = typeof body?.url === "string" ? body.url : "";

    if (!rawUrl.trim()) {
      return NextResponse.json({ error: "Missing URL" }, { status: 400 });
    }

    const url = normalizeGoogleMapsInput(rawUrl);

    if (body?.mode === "strictFast") {
      const r = await resolveStrictFast(url, STRICT_FAST_TOTAL_MS);
      if (!r.ok) {
        return NextResponse.json(
          {
            ok: false,
            ...(r.resolvedUrl ? { resolvedUrl: r.resolvedUrl } : {}),
            placeName: r.placeName ?? null,
            reason: r.reason,
          },
          { status: 200 }
        );
      }
      return NextResponse.json({
        ok: true,
        latitude: r.latitude,
        longitude: r.longitude,
        placeName: r.placeName,
        resolvedUrl: r.resolvedUrl,
        source: r.source,
        approximate: r.approximate === true,
      });
    }

    let finalData = parseGoogleMapsUrl(url);
    let resolvedUrl = url;
    let nominatimImportance: number | undefined;
    let coordsFromNominatim = false;
    let mapsPageHtml: string | null = null;
    const mustResolveGoogle = needsGooglePageFetch(url);

    // ── Bước 1: URL tĩnh (không phải short link) ──────────────────────────────
    // Thử Nominatim ngay nếu URL đã có q= text và không cần fetch Google.
    if (!finalData && !mustResolveGoogle) {
      const mapsTextQ = extractTextSearchQueryFromMapsUrl(url);
      if (mapsTextQ) {
        const geo = await geocodeFromMapsResolvedUrl(
          url,
          GEOCODE_MAX_TRIES_NOMINATIM_BRIDGE,
          null
        );
        if (geo) {
          coordsFromNominatim = true;
          nominatimImportance = geo.importance;
          finalData = {
            latitude: geo.latitude,
            longitude: geo.longitude,
            placeName: geo.placeName || mapsTextQ,
          };
        }
      }
    }

    if (!finalData && !mustResolveGoogle) {
      const slug = placeSlugFromMapsPath(url);
      if (slug) {
        const geo = await geocodeFallback(slug);
        if (geo) {
          coordsFromNominatim = true;
          nominatimImportance = geo.importance;
          finalData = {
            latitude: geo.latitude,
            longitude: geo.longitude,
            placeName: geo.placeName ?? slug,
          };
        }
      }
    }

    // ── Bước 2: Short link / URL cần fetch Google ──────────────────────────────
    if (!finalData && mustResolveGoogle) {
      try {
        // 2a. Expand redirect (GET cho short links — HEAD bị Google chặn)
        resolvedUrl = await expandUrlFollowingRedirects(url);

        // 2b. Parse URL sau redirect (thường có @lat,lng hoặc !3d!4d)
        finalData = parseGoogleMapsUrl(resolvedUrl);

        // 2c. Nếu vẫn chưa có tọa độ → GET trang HTML đầy đủ
        if (!finalData) {
          // Với short link: fetch URL gốc (sẽ follow redirect tự động), không phải resolvedUrl
          // vì resolvedUrl từ HEAD có thể vẫn là URL trung gian.
          const fetchStartUrl = isShortMapsLink(url) ? url : resolvedUrl;

          const pageRes = await fetch(fetchStartUrl, {
            method: "GET",
            redirect: "follow",
            signal: AbortSignal.timeout(GOOGLE_PAGE_FETCH_MS),
            headers: browserLikeHeaders,
          });

          // Cập nhật resolvedUrl từ response.url (URL cuối sau tất cả redirect)
          if (pageRes.url && pageRes.url !== fetchStartUrl) {
            resolvedUrl = pageRes.url;
          }

          mapsPageHtml = await pageRes.text();

          // Thử parse lại URL cuối (response.url thường có @lat,lng đầy đủ)
          finalData = parseGoogleMapsUrl(resolvedUrl);

          // Thử extract từ HTML
          if (!finalData) {
            const fromHtml = coordsFromMapsHtml(mapsPageHtml);
            if (fromHtml) {
              const merged = await reconcileHtmlCoordsWithGeocode(
                {
                  latitude: fromHtml.latitude,
                  longitude: fromHtml.longitude,
                  placeName: fromHtml.placeName,
                },
                resolvedUrl,
                mapsPageHtml
              );
              finalData = {
                latitude: merged.latitude,
                longitude: merged.longitude,
                placeName: merged.placeName,
              };
              if (merged.usedNominatimCoords) {
                coordsFromNominatim = true;
                nominatimImportance = merged.nominatimImportance;
              }
            }
          }
        }

        // 2d. Có tọa độ nhưng thiếu placeName → enrich từ HTML
        if (finalData && !finalData.placeName) {
          if (!mapsPageHtml) {
            // Chưa fetch HTML → fetch để lấy tên
            try {
              const pageRes = await fetch(
                isShortMapsLink(url) ? url : resolvedUrl,
                {
                  method: "GET",
                  redirect: "follow",
                  signal: AbortSignal.timeout(GOOGLE_PAGE_FETCH_MS),
                  headers: browserLikeHeaders,
                }
              );
              if (pageRes.url && pageRes.url !== resolvedUrl) {
                resolvedUrl = pageRes.url;
              }
              mapsPageHtml = await pageRes.text();
            } catch {
              // Bỏ qua nếu fetch thất bại; tọa độ đã có
            }
          }
          if (mapsPageHtml) {
            const title = extractCleanPlaceTitleFromMapsHtml(mapsPageHtml);
            if (title) {
              finalData = { ...finalData, placeName: title };
            }
          }
        }

        // 2e. Fallback Nominatim từ q= trong resolved URL
        if (!finalData) {
          const mapsTextQ = extractTextSearchQueryFromMapsUrl(resolvedUrl);
          if (mapsTextQ) {
            const geo = await geocodeFromMapsResolvedUrl(
              resolvedUrl,
              GEOCODE_MAX_TRIES_NOMINATIM_BRIDGE,
              mapsPageHtml
            );
            if (geo) {
              coordsFromNominatim = true;
              nominatimImportance = geo.importance;
              finalData = {
                latitude: geo.latitude,
                longitude: geo.longitude,
                placeName: geo.placeName || mapsTextQ,
              };
            }
          }
        }

        // 2f. Fallback Nominatim từ /place/slug
        if (!finalData) {
          const slug = placeSlugFromMapsPath(resolvedUrl);
          if (slug) {
            const geo = await geocodeFallback(slug, GEOCODE_MAX_TRIES_RESOLVER);
            if (geo) {
              coordsFromNominatim = true;
              nominatimImportance = geo.importance;
              finalData = {
                latitude: geo.latitude,
                longitude: geo.longitude,
                placeName: geo.placeName ?? slug,
              };
            }
          }
        }
      } catch (err) {
        const name =
          err instanceof Error ? err.name : typeof err === "string" ? err : "";
        const timedOut = name === "TimeoutError" || name === "AbortError";
        const msg = timedOut
          ? "Hết thời gian chờ Google Maps. Thử lại sau hoặc dán link khác."
          : "Không kết nối được Google Maps. Thử lại hoặc dùng link khác.";
        return NextResponse.json(
          { error: msg, resolvedUrl: url },
          { status: 422 }
        );
      }
    }

    if (!finalData) {
      return NextResponse.json(
        { error: "Could not parse location", resolvedUrl },
        { status: 422 }
      );
    }

    const nominatimLowConfidence =
      coordsFromNominatim &&
      nominatimImportance !== undefined &&
      nominatimImportance < NOMINATIM_LOW_IMPORTANCE_THRESHOLD;

    return NextResponse.json({
      ...finalData,
      resolvedUrl,
      ...(coordsFromNominatim && nominatimImportance !== undefined
        ? { nominatimImportance }
        : {}),
      ...(nominatimLowConfidence ? { nominatimLowConfidence: true } : {}),
    });
  } catch (error) {
    console.error("Resolve Error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}