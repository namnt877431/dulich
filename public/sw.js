/* Minimal service worker for PWA.
 * - Allows installable PWA (manifest-based)
 * - Provides basic caching for same-origin GET requests
 */

const VERSION = "v2";
const CACHE = `dulich-cache-${VERSION}`;

self.addEventListener("install", (event) => {
  // Activate SW immediately
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Clean old caches
      const keys = await caches.keys();
      await Promise.all(
        keys.map((k) => (k !== CACHE ? caches.delete(k) : Promise.resolve()))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // Only handle same-origin requests
  if (url.origin !== self.location.origin) return;

  // Never intercept dynamic data: API (incl. SSE realtime), RSC payloads, Server Actions.
  const accept = req.headers.get("accept") || "";
  if (
    url.pathname.startsWith("/api/") ||
    accept.includes("text/event-stream") ||
    req.headers.has("rsc") ||
    url.searchParams.has("_rsc")
  ) {
    return;
  }

  // Pages: network first (always fresh data / auth state), cache only as offline fallback.
  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          if (fresh.ok) {
            const cache = await caches.open(CACHE);
            cache.put(req, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cached = await caches.match(req);
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // Static assets: cache first.
  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;

      const fresh = await fetch(req);
      const contentType = fresh.headers.get("content-type") || "";
      if (
        fresh.ok &&
        (contentType.includes("javascript") ||
          contentType.includes("css") ||
          contentType.includes("svg") ||
          contentType.includes("image") ||
          contentType.includes("font"))
      ) {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone()).catch(() => {});
      }
      return fresh;
    })().catch(() => caches.match(req))
  );
});
