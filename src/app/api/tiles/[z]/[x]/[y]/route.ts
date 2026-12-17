import { getCurrentUser } from "@/lib/server/session";

/**
 * Ảnh nền bản đồ đi qua app: có mạng hoặc trình chặn không cho điện thoại tới thẳng OpenStreetMap.
 * Giữ lại các ô vừa xem để không hỏi OpenStreetMap nhiều lần (theo quy định dùng tile của họ).
 */
const MAX_TILES = 600; // khoảng 12 MB
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const tiles = new Map<string, { body: ArrayBuffer; at: number }>();
const pending = new Map<string, Promise<ArrayBuffer>>();

async function load(key: string): Promise<ArrayBuffer> {
  const res = await fetch(`https://tile.openstreetmap.org/${key}.png`, {
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
    headers: { "User-Agent": "trip-planner-tile-cache/1.0" },
  });
  if (!res.ok || !res.headers.get("content-type")?.startsWith("image/")) {
    throw new Error(`tile ${res.status}`);
  }
  const body = await res.arrayBuffer();
  tiles.delete(key);
  tiles.set(key, { body, at: Date.now() });
  if (tiles.size > MAX_TILES) tiles.delete(tiles.keys().next().value!);
  return body;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ z: string; x: string; y: string }> }
) {
  const raw = await params;
  const [z, x, y] = [raw.z, raw.x, raw.y].map((v) => (/^\d{1,6}$/.test(v) ? Number(v) : -1));
  if (z < 0 || z > 19 || x < 0 || y < 0 || x >= 2 ** z || y >= 2 ** z) {
    return new Response(null, { status: 400 });
  }
  if (!(await getCurrentUser())) return new Response(null, { status: 401 });

  const key = `${z}/${x}/${y}`;
  const kept = tiles.get(key);
  let body = kept && Date.now() - kept.at < KEEP_MS ? kept.body : null;
  if (!body) {
    try {
      let job = pending.get(key);
      if (!job) {
        job = load(key).finally(() => pending.delete(key));
        pending.set(key, job);
      }
      body = await job;
    } catch {
      // Ô cũ vẫn hơn ô trống
      if (!kept) return new Response(null, { status: 502 });
      body = kept.body;
    }
  }
  return new Response(body, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=604800",
    },
  });
}
