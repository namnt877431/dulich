import "server-only";
import { getSql } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/session";
import type { Profile } from "@/lib/types/database";

/**
 * Phân quyền thay cho RLS của Supabase trước đây. Quy tắc giữ nguyên như các policy cũ:
 *
 *   trips          xem: thành viên hoặc người tạo · sửa: owner/editor · xóa: owner
 *   trip_members   xem: thành viên · thêm: owner/editor · sửa role: owner
 *                  xóa: owner, hoặc chính mình rời chuyến
 *   itinerary      xem: thành viên · thêm/sửa/xóa: owner/editor
 *   chuẩn bị       xem: thành viên · thêm/sửa/xóa: owner/editor
 *                  đánh dấu đã xếp: xem checkPackingItemAction
 *   expenses       xem: thành viên · thêm: owner/editor
 *                  sửa/xóa: người trả tiền hoặc owner
 *   expense_splits xem: thành viên · thêm/sửa/xóa: owner/editor
 *   profiles       xem: mọi người đã đăng nhập
 */

export type TripRole = "owner" | "editor" | "viewer";

export class AuthzError extends Error {
  constructor(
    message: string,
    readonly code: "unauthorized" | "forbidden" | "not_found" = "forbidden"
  ) {
    super(message);
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

export function assertUuid(v: unknown, what = "id"): asserts v is string {
  if (!isUuid(v)) throw new AuthzError(`${what} không hợp lệ`, "not_found");
}

export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) throw new AuthzError("Bạn cần đăng nhập", "unauthorized");
  return user;
}

export async function getTripRole(
  tripId: string,
  userId: string
): Promise<TripRole | null> {
  if (!isUuid(tripId)) return null;
  const rows = await getSql()<{ role: TripRole }[]>`
    select role from trip_members where trip_id = ${tripId} and user_id = ${userId}
  `;
  return rows[0]?.role ?? null;
}

/** Thành viên chuyến (hoặc người tạo chuyến) mới được xem. */
export async function requireTripViewer(tripId: string) {
  const user = await requireUser();
  assertUuid(tripId, "Chuyến đi");
  const rows = await getSql()<{ role: TripRole | null; created_by: string }[]>`
    select m.role, t.created_by
    from trips t
    left join trip_members m on m.trip_id = t.id and m.user_id = ${user.id}
    where t.id = ${tripId}
  `;
  const row = rows[0];
  if (!row || (!row.role && row.created_by !== user.id)) {
    // Không tiết lộ chuyến có tồn tại hay không.
    throw new AuthzError("Không tìm thấy chuyến đi", "not_found");
  }
  return { user, role: row.role };
}

export async function requireTripEditor(tripId: string) {
  const { user, role } = await requireTripViewer(tripId);
  if (role !== "owner" && role !== "editor") {
    throw new AuthzError("Bạn chỉ có quyền xem chuyến đi này");
  }
  return { user, role };
}

export async function requireTripOwner(tripId: string) {
  const { user, role } = await requireTripViewer(tripId);
  if (role !== "owner") {
    throw new AuthzError("Chỉ chủ chuyến đi mới làm được việc này");
  }
  return { user, role };
}
