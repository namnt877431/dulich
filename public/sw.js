/* Minimal service worker for PWA.
 * - Allows installable PWA (manifest-based)
 * - Provides basic caching for same-origin GET requests
 */

const VERSION = "v1";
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
  // Only cache same-origin requests
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;

      // Network first, then cache
      const fresh = await fetch(req);
      const contentType = fresh.headers.get("content-type") || "";
      // Cache only html/css/js/image/svg/text to avoid large binaries
      if (
        contentType.includes("text") ||
        contentType.includes("javascript") ||
        contentType.includes("css") ||
        contentType.includes("svg") ||
        contentType.includes("image")
      ) {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone()).catch(() => {});
      }
      return fresh;
    })().catch(() => {
      // If network fails, fallback to cache (if any)
      return caches.match(req);
    })
  );
});

