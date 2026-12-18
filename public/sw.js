/* Minimal service worker for PWA.
 * - Allows installable PWA (manifest-based)
 * - Provides basic caching for same-origin GET requests
 */

const VERSION = "v4";
const CACHE = `dulich-cache-${VERSION}`;

// Trang chưa từng mở thì không có bản lưu: báo mất mạng thay vì màn hình lỗi của trình duyệt.
function offlinePage() {
  return new Response(
    `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mất mạng</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:12px;padding:24px;text-align:center;font-family:system-ui,sans-serif;color:#123640;background:#FFE3CB">
<h1 style="margin:0;font-size:28px">Không có mạng</h1><p style="margin:0">Trang này chưa được lưu trên máy. Kết nối mạng rồi thử lại.</p>
<button onclick="location.reload()" style="margin-top:8px;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:#D64C15;color:#fff;font:600 16px system-ui">Thử lại</button></body></html>`,
    { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }
  );
}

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
          return cached || offlinePage();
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

// Thông báo đẩy từ máy chủ (xem src/lib/server/push.ts)
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data && event.data.text() };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Du Lịch Zi Zu", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag,
      renotify: !!data.tag,
      lang: "vi",
      data: { url: data.url || "/" },
    })
  );
});

// Bấm vào thông báo: dùng lại cửa sổ app đang mở, không thì mở mới
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        if (open.url !== target && "navigate" in open) await open.navigate(target).catch(() => {});
        return;
      }
      await self.clients.openWindow(target);
    })()
  );
});
