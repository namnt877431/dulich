import { NextResponse } from "next/server";
import { vietmapApiKey, vietmapPlace } from "@/lib/services/vietmap";

/**
 * Lấy tọa độ cho gợi ý Vietmap đã chọn: GET /api/place-detail?refid=auto:...
 */
export async function GET(req: Request) {
  const refid = new URL(req.url).searchParams.get("refid")?.trim() ?? "";
  if (!refid || refid.length > 500) {
    return NextResponse.json({ error: "Thiếu refid" }, { status: 400 });
  }
  if (!vietmapApiKey()) {
    return NextResponse.json(
      { error: "Chưa cấu hình VIETMAP_API_KEY" },
      { status: 503 }
    );
  }

  const place = await vietmapPlace(refid, { signal: req.signal });
  if (!place) {
    return NextResponse.json(
      { error: "Không lấy được tọa độ địa điểm" },
      { status: 502 }
    );
  }
  return NextResponse.json({
    lat: place.lat,
    lon: place.lng,
    name: place.name,
    displayName: place.displayName,
  });
}
