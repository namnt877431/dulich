import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createShareToken, type ShareScope } from "@/lib/share-links";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: tripId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: member } = await supabase
    .from("trip_members")
    .select("id")
    .eq("trip_id", tripId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    let scope: ShareScope = "full";
    const ct = _req.headers.get("content-type") ?? "";
    if (ct.includes("application/json")) {
      const body = (await _req.json().catch(() => ({}))) as {
        scope?: string;
      };
      if (body.scope === "expenses") scope = "expenses";
    }

    const token = createShareToken(tripId, scope);
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? new URL(_req.url).origin;
    const shareUrl = `${origin}/share/${token}`;

    return NextResponse.json({ shareUrl });
  } catch (error) {
    console.error("create share link failed", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg === "Missing SHARE_LINK_SECRET") {
      return NextResponse.json(
        {
          error:
            "Chưa cấu hình SHARE_LINK_SECRET. Thêm biến này vào môi trường deploy (ví dụ chuỗi ngẫu nhiên 32+ ký tự).",
        },
        { status: 500 }
      );
    }
    return NextResponse.json({ error: "Cannot create share link" }, { status: 500 });
  }
}
