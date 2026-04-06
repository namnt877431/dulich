import { NextResponse } from "next/server";

const NOMINATIM_MS = 8_000;

/** Reverse geocode cho bản đồ chọn điểm (client gọi qua app để đúng User-Agent / tránh CORS). */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const lat = searchParams.get("lat");
    const lon = searchParams.get("lon");
    if (!lat || !lon) {
      return NextResponse.json({ error: "Thiếu lat hoặc lon" }, { status: 400 });
    }
    const la = parseFloat(lat);
    const lo = parseFloat(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) {
      return NextResponse.json({ error: "lat/lon không hợp lệ" }, { status: 400 });
    }

    const url =
      "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
      encodeURIComponent(String(la)) +
      "&lon=" +
      encodeURIComponent(String(lo));
    const res = await fetch(url, {
      signal: AbortSignal.timeout(NOMINATIM_MS),
      headers: {
        "User-Agent": "DuLichZiZu/1.0 (itinerary; location picker reverse)",
        accept: "application/json",
      },
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Nominatim không phản hồi" },
        { status: 502 }
      );
    }
    const data = (await res.json()) as {
      display_name?: string;
      name?: string;
    };
    const displayName = data.display_name?.trim();
    if (!displayName) {
      return NextResponse.json({ displayName: null });
    }
    return NextResponse.json({ displayName });
  } catch {
    return NextResponse.json({ error: "Lỗi reverse geocode" }, { status: 500 });
  }
}
