import "server-only";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getSql } from "@/lib/server/db";
import type { Profile } from "@/lib/types/database";

/**
 * Phiên đăng nhập lưu trong DB (bảng sessions).
 * Cookie chỉ chứa token ngẫu nhiên; DB lưu sha256(token) để lộ DB không lộ phiên.
 * Hết hạn trượt: còn dưới RENEW_BEFORE thì gia hạn thêm SESSION_DAYS
 * (cookie được proxy.ts làm mới ở mỗi lần điều hướng).
 */
export const SESSION_COOKIE = "dl_session";
export const SESSION_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
const RENEW_BEFORE_MS = 150 * DAY_MS;

export const PROFILE_COLUMNS = ["id", "email", "display_name", "avatar_url", "created_at"] as const;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure:
      process.env.COOKIE_SECURE !== undefined
        ? process.env.COOKIE_SECURE === "true"
        : process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires,
  };
}

/** Tạo phiên mới và đặt cookie. Chỉ gọi trong Server Action / Route Handler. */
export async function createSession(userId: string): Promise<void> {
  const sql = getSql();
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * DAY_MS);
  await sql`
    insert into sessions (id, user_id, expires_at)
    values (${hashToken(token)}, ${userId}, ${expires.toISOString()})
  `;
  // Dọn phiên hết hạn của người này cho gọn bảng.
  await sql`delete from sessions where user_id = ${userId} and expires_at < now()`;
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(expires));
}

/** Xóa phiên hiện tại (đăng xuất). */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await getSql()`delete from sessions where id = ${hashToken(token)}`;
  }
  store.delete(SESSION_COOKIE);
}

/** Người dùng của request hiện tại (đọc DB 1 lần mỗi request). */
export const getCurrentUser = cache(async (): Promise<Profile | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 200) return null;
  const sql = getSql();
  const id = hashToken(token);
  const rows = await sql<(Profile & { expires_at: string })[]>`
    select p.id, p.email, p.display_name, p.avatar_url, p.created_at, s.expires_at
    from sessions s
    join profiles p on p.id = s.user_id
    where s.id = ${id} and s.expires_at > now()
  `;
  const row = rows[0];
  if (!row) return null;

  if (new Date(row.expires_at).getTime() - Date.now() < RENEW_BEFORE_MS) {
    const next = new Date(Date.now() + SESSION_DAYS * DAY_MS);
    await sql`update sessions set expires_at = ${next.toISOString()} where id = ${id}`;
  }

  const { expires_at: _ignored, ...profile } = row;
  void _ignored;
  return profile;
});
