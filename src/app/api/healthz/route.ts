import { getSql } from "@/lib/server/db";

/** Health check cho Docker/Caddy: app chạy và kết nối được DB. */
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await getSql()`select 1`;
    return new Response("ok", { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("db unavailable", { status: 503 });
  }
}
