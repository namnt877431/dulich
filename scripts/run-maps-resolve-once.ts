import {
  extractCleanPlaceTitleFromMapsHtml,
  extractLatLngFromMapsDataBlob,
  extractTextSearchQueryFromMapsHtml,
  extractTextSearchQueryFromMapsUrl,
  nominatimWaterfallQueryCandidates,
  normalizeGoogleMapsInput,
  parseGoogleMapsUrl,
} from "../src/lib/utils/google-maps";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

async function expandHead(start: string): Promise<string> {
  let current = normalizeGoogleMapsInput(start);
  for (let hop = 0; hop < 15; hop++) {
    const res = await fetch(current, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
      headers: { "User-Agent": UA, Accept: "*/*" },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("Location");
      await res.body?.cancel().catch(() => {});
      if (!loc) return current;
      current = new URL(loc, current).href;
      continue;
    }
    await res.body?.cancel().catch(() => {});
    return current;
  }
  return current;
}

async function getFinalUrlAndHtml(startUrl: string): Promise<{
  url: string;
  html: string;
}> {
  const res = await fetch(startUrl, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(25000),
    headers: {
      "User-Agent": UA,
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
    },
  });
  const html = await res.text();
  return { url: res.url, html };
}

async function nominatimOnce(q: string) {
  const endpoint =
    "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" +
    encodeURIComponent(q);
  const res = await fetch(endpoint, {
    signal: AbortSignal.timeout(12000),
    headers: {
      "User-Agent": "DuLichZiZu/1.0 (one-off resolve test)",
      accept: "application/json",
    },
  });
  if (!res.ok) return { error: res.status };
  return res.json() as Promise<
    Array<{
      lat?: string;
      lon?: string;
      display_name?: string;
      importance?: number;
    }>
  >;
}

async function main() {
  const short =
    process.argv[2] ||
    "https://maps.app.goo.gl/VJ26YgY7w1gtRHAW8?g_st=iz";

  const afterHead = await expandHead(short);
  const fetchStart =
    new URL(afterHead).hostname === "maps.app.goo.gl" ||
    new URL(afterHead).hostname === "goo.gl"
      ? short
      : afterHead;

  const { url: resolved, html } = await getFinalUrlAndHtml(fetchStart);
  const fromUrl = parseGoogleMapsUrl(resolved);
  const qUrl = extractTextSearchQueryFromMapsUrl(resolved);
  const qHtml = extractTextSearchQueryFromMapsHtml(html);
  const titleClean = extractCleanPlaceTitleFromMapsHtml(html);
  const pbInHtml = extractLatLngFromMapsDataBlob(html);
  const waterfall = nominatimWaterfallQueryCandidates(resolved, html);

  let firstHit: {
    lat?: string;
    lon?: string;
    display_name?: string;
    importance?: number;
  } | null = null;
  let winningQuery = "";

  const maxTry = Math.min(10, waterfall.length);
  for (let i = 0; i < maxTry; i++) {
    const kw = waterfall[i];
    const data = await nominatimOnce(kw);
    if (Array.isArray(data) && data[0]?.lat && data[0]?.lon) {
      firstHit = data[0];
      winningQuery = kw;
      break;
    }
    await new Promise((r) => setTimeout(r, 1100));
  }

  console.log(
    JSON.stringify(
      {
        input: short,
        afterHead,
        resolvedUrl: resolved,
        parseGoogleMapsUrl: fromUrl,
        qFromUrl: qUrl,
        qFromHtml: qHtml,
        titleClean,
        embeddedPbInHtml: pbInHtml,
        nominatimWaterfallCount: waterfall.length,
        nominatimWaterfallPreview: waterfall.slice(0, 8),
        firstNominatimHit: firstHit,
        winningQuery,
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
