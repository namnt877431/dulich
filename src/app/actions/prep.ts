"use server";

import { z } from "zod";
import { getSql } from "@/lib/server/db";
import {
  assertUuid,
  getTripRole,
  requireTripEditor,
  requireTripViewer,
} from "@/lib/server/authz";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { publishTripChange } from "@/lib/server/events";
import { noticePrep } from "@/lib/server/notify";
import { listPrep, type TripPrep } from "@/lib/server/queries";
import type { NoteScope, PackingKind } from "@/lib/types/database";

const MAX_ITEMS = 300;
const MAX_NOTES = 100;

const titleSchema = z
  .string()
  .trim()
  .min(1, "Nhập tên món đồ")
  .max(120, "Tên món đồ tối đa 120 ký tự");
const kindSchema = z.enum(["each", "shared"]);
const scopeSchema = z.enum(["before", "trip"]);
const bodySchema = z
  .string()
  .trim()
  .min(1, "Nhập nội dung lưu ý")
  .max(4000, "Lưu ý tối đa 4000 ký tự");

async function packingItem(itemId: string) {
  assertUuid(itemId, "Món đồ");
  const [row] = await getSql()<
    { trip_id: string; kind: PackingKind; assignee_id: string | null }[]
  >`select trip_id, kind, assignee_id from packing_items where id = ${itemId}`;
  if (!row) throw new ActionFail("Món đồ này đã bị xóa", "not_found");
  return row;
}

async function tripIdOfNote(noteId: string): Promise<string> {
  assertUuid(noteId, "Lưu ý");
  const [row] = await getSql()<{ trip_id: string }[]>`
    select trip_id from trip_notes where id = ${noteId}
  `;
  if (!row) throw new ActionFail("Lưu ý này đã bị xóa", "not_found");
  return row.trip_id;
}

export async function listPrepAction(tripId: string) {
  return runAction<TripPrep>(async () => {
    await requireTripViewer(tripId);
    return listPrep(tripId);
  });
}

/** Thêm một hoặc nhiều món (dán cả danh sách). Món trùng tên trong cùng nhóm được bỏ qua. */
export async function addPackingItemsAction(tripId: string, titles: string[], kind: PackingKind) {
  return runAction(async () => {
    const { user } = await requireTripEditor(tripId);
    const list = z.array(titleSchema).min(1).max(50, "Thêm tối đa 50 món mỗi lần").parse(titles);
    const k = kindSchema.parse(kind);
    let added: string[] = [];
    await getSql().begin(async (tx) => {
      const current = await tx<{ title: string; kind: PackingKind }[]>`
        select title, kind from packing_items where trip_id = ${tripId}
      `;
      const seen = new Set(current.filter((i) => i.kind === k).map((i) => i.title.toLowerCase()));
      const fresh = list.filter((t) => {
        const key = t.toLowerCase();
        return seen.has(key) ? false : seen.add(key);
      });
      if (current.length + fresh.length > MAX_ITEMS) {
        throw new ActionFail(`Danh sách tối đa ${MAX_ITEMS} món`);
      }
      added = fresh;
      for (const title of fresh) {
        await tx`
          insert into packing_items (trip_id, title, kind, created_by)
          values (${tripId}, ${title}, ${k}, ${user.id})
        `;
      }
    });
    publishTripChange(tripId, "prep");
    if (added.length > 0) noticePrep(tripId, user.id, { items: added });
    return true;
  });
}

export async function renamePackingItemAction(itemId: string, title: string) {
  return runAction(async () => {
    const { trip_id } = await packingItem(itemId);
    await requireTripEditor(trip_id);
    await getSql()`update packing_items set title = ${titleSchema.parse(title)} where id = ${itemId}`;
    publishTripChange(trip_id, "prep");
    return true;
  });
}

export async function deletePackingItemAction(itemId: string) {
  return runAction(async () => {
    const { trip_id } = await packingItem(itemId);
    await requireTripEditor(trip_id);
    await getSql()`delete from packing_items where id = ${itemId}`;
    publishTripChange(trip_id, "prep");
    return true;
  });
}

/** Giao một món đồ chung cho ai mang (null: chưa ai). */
export async function assignPackingItemAction(itemId: string, userId: string | null) {
  return runAction(async () => {
    const { trip_id, kind } = await packingItem(itemId);
    await requireTripEditor(trip_id);
    if (kind !== "shared") throw new ActionFail("Chỉ đồ chung mới cần người mang");
    if (userId !== null) {
      assertUuid(userId, "Thành viên");
      if (!(await getTripRole(trip_id, userId))) {
        throw new ActionFail("Người này không còn trong chuyến đi");
      }
    }
    await getSql()`update packing_items set assignee_id = ${userId} where id = ${itemId}`;
    publishTripChange(trip_id, "prep");
    return true;
  });
}

/**
 * Đánh dấu đã xếp. Đồ cá nhân: ai cũng tự đánh dấu phần mình, kể cả người chỉ xem.
 * Đồ chung: một dấu cho cả nhóm, do người sửa được chuyến hoặc người nhận mang đánh dấu.
 */
export async function checkPackingItemAction(itemId: string, done: boolean) {
  return runAction(async () => {
    const { trip_id, kind, assignee_id } = await packingItem(itemId);
    const { user, role } = await requireTripViewer(trip_id);
    const sql = getSql();
    if (kind === "shared" && role !== "owner" && role !== "editor" && assignee_id !== user.id) {
      throw new ActionFail("Món này do người khác mang", "forbidden");
    }
    if (done) {
      await sql`
        insert into packing_checks (item_id, user_id) values (${itemId}, ${user.id})
        on conflict do nothing
      `;
    } else if (kind === "shared") {
      await sql`delete from packing_checks where item_id = ${itemId}`;
    } else {
      await sql`delete from packing_checks where item_id = ${itemId} and user_id = ${user.id}`;
    }
    publishTripChange(trip_id, "prep");
    return true;
  });
}

export async function createNoteAction(tripId: string, body: string, scope: NoteScope) {
  return runAction(async () => {
    const { user } = await requireTripEditor(tripId);
    const text = bodySchema.parse(body);
    const when = scopeSchema.parse(scope);
    const sql = getSql();
    const [{ count }] = await sql<{ count: number }[]>`
      select count(*)::int as count from trip_notes where trip_id = ${tripId}
    `;
    if (count >= MAX_NOTES) throw new ActionFail(`Tối đa ${MAX_NOTES} lưu ý mỗi chuyến`);
    await sql`
      insert into trip_notes (trip_id, body, scope, created_by)
      values (${tripId}, ${text}, ${when}, ${user.id})
    `;
    publishTripChange(tripId, "prep");
    noticePrep(tripId, user.id, { notes: [text] });
    return true;
  });
}

export async function updateNoteAction(noteId: string, body: string, scope: NoteScope) {
  return runAction(async () => {
    const tripId = await tripIdOfNote(noteId);
    await requireTripEditor(tripId);
    await getSql()`
      update trip_notes set body = ${bodySchema.parse(body)}, scope = ${scopeSchema.parse(scope)}
      where id = ${noteId}
    `;
    publishTripChange(tripId, "prep");
    return true;
  });
}

export async function deleteNoteAction(noteId: string) {
  return runAction(async () => {
    const tripId = await tripIdOfNote(noteId);
    await requireTripEditor(tripId);
    await getSql()`delete from trip_notes where id = ${noteId}`;
    publishTripChange(tripId, "prep");
    return true;
  });
}
