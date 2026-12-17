import { NextResponse, type NextRequest } from "next/server";

/**
 * Chặn sớm người chưa đăng nhập (chỉ xem có cookie phiên hay không — rẻ, không gọi DB).
 * Kiểm tra phiên thật nằm ở server: getCurrentUser()/requireUser() trong mỗi trang,
 * Server Action và Route Handler. Cookie hợp lệ được gia hạn thêm 180 ngày mỗi lần điều hướng.
 *
 * Giữ đồng bộ tên cookie / số ngày với src/lib/server/session.ts.
 */
const SESSION_COOKIE = "dl_session";
const SESSION_DAYS = 180;

const PUBLIC_PREFIXES = ["/login", "/register", "/share", "/api/healthz"];

function isPublic(pathname: string) {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!token && !isPublic(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const res = NextResponse.next();
  // Gia hạn cookie khi điều hướng trang (không làm với API/Server Action để khỏi ghi đè
  // cookie vừa được đặt/xóa lúc đăng nhập/đăng xuất).
  if (
    token &&
    request.method === "GET" &&
    !pathname.startsWith("/api/") &&
    !request.headers.has("next-action")
  ) {
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure:
        process.env.COOKIE_SECURE !== undefined
          ? process.env.COOKIE_SECURE === "true"
          : process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    });
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|icons/|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
