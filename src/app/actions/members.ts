"use server";

import { z } from "zod";
import { getSql } from "@/lib/server/db";
import {
  assertUuid,
  requireTripEditor,
  requireTripOwner,
  requireTripViewer,
  type TripRole,
} from "@/lib/server/authz";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { publishTripChange } from "@/lib/server/events";
import { listMembers, type MemberWithProfile } from "@/lib/server/queries";

const roleSchema = z.enum(["owner", "editor", "viewer"]);

export async function listMembersAction(tripId: string) {
  return runAction<MemberWithProfile[]>(async () => {
    await requireTripViewer(tripId);
    return listMembers(tripId);
  });
}

/** Mời người đã có tài khoản vào chuyến (owner/editor). Chỉ owner mới cấp được quyền owner. */
export async function inviteMemberAction(tripId: string, email: string, role: TripRole) {
  return runAction(async () => {
    const { role: myRole } = await requireTripEditor(tripId);
    const r = roleSchema.parse(role);
    if (r === "owner" && myRole !== "owner") {
      throw new ActionFail("Chỉ chủ chuyến mới thêm được chủ khác", "forbidden");
    }
    const normalized = z.string().trim().toLowerCase().email("Email không hợp lệ").parse(email);

    const sql = getSql();
    const users = await sql<{ id: string }[]>`select id from profiles where email = ${normalized}`;
    if (!users[0]) throw new ActionFail("Không tìm thấy người dùng với email này.", "not_found");

    const inserted = await sql`
      insert into trip_members (trip_id, user_id, role)
      values (${tripId}, ${users[0].id}, ${r})
      on conflict (trip_id, user_id) do nothing
      returning id
    `;
    if (inserted.length === 0) throw new ActionFail("Người dùng này đã là thành viên.", "conflict");
    publishTripChange(tripId, "members");
    return true;
  });
}

async function memberRow(memberId: string) {
  assertUuid(memberId, "Thành viên");
  const rows = await getSql()<{ trip_id: string; user_id: string }[]>`
    select trip_id, user_id from trip_members where id = ${memberId}
  `;
  if (!rows[0]) throw new ActionFail("Không tìm thấy thành viên", "not_found");
  return rows[0];
}

/** Xóa thành viên: owner xóa người khác, hoặc tự rời chuyến. */
export async function removeMemberAction(memberId: string) {
  return runAction(async () => {
    const m = await memberRow(memberId);
    const { user, role } = await requireTripViewer(m.trip_id);
    if (m.user_id !== user.id && role !== "owner") {
      throw new ActionFail("Chỉ chủ chuyến mới xóa được thành viên", "forbidden");
    }
    await getSql()`delete from trip_members where id = ${memberId}`;
    publishTripChange(m.trip_id, "members");
    return true;
  });
}

/** Đổi quyền thành viên (chỉ owner). */
export async function updateMemberRoleAction(memberId: string, role: TripRole) {
  return runAction(async () => {
    const m = await memberRow(memberId);
    await requireTripOwner(m.trip_id);
    const r = roleSchema.parse(role);
    await getSql()`update trip_members set role = ${r} where id = ${memberId}`;
    publishTripChange(m.trip_id, "members");
    return true;
  });
}
