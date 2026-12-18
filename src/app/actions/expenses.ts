"use server";

import { z } from "zod";
import { getSql } from "@/lib/server/db";
import { assertUuid, isUuid, requireTripEditor, requireTripViewer } from "@/lib/server/authz";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { publishTripChange } from "@/lib/server/events";
import { noticePaid } from "@/lib/server/notify";
import { listExpensesWithSplits } from "@/lib/server/queries";
import type { ExpenseWithSplits } from "@/lib/types/database";

export async function listExpensesAction(tripId: string) {
  return runAction<ExpenseWithSplits[]>(async () => {
    await requireTripViewer(tripId);
    return listExpensesWithSplits(tripId);
  });
}

const sanitize = (v: string) => v.replace(/<[^>]*>/g, "").replace(/[<>"'&]/g, "");

const createExpenseSchema = z.object({
  title: z.string().trim().min(1, "Tiêu đề là bắt buộc").max(200).transform(sanitize),
  amount: z.number().positive("Số tiền phải lớn hơn 0").max(1e10, "Số tiền quá lớn"),
  currency: z.string().trim().min(1).max(10).default("VND"),
  payerId: z.string().refine(isUuid, "Người trả không hợp lệ"),
  category: z.enum(["transport", "accommodation", "food", "activity", "shopping", "other"]),
  notes: z
    .string()
    .max(500)
    .nullish()
    .transform((v) => (v ? sanitize(v) : null)),
  splitUserIds: z
    .array(z.string().refine(isUuid, "Thành viên không hợp lệ"))
    .min(1, "Chọn ít nhất một thành viên")
    .max(200),
});

/** Thêm chi phí và chia đều cho các thành viên được chọn. */
export async function createExpenseAction(
  tripId: string,
  input: z.input<typeof createExpenseSchema>
) {
  return runAction<{ id: string }>(async () => {
    await requireTripEditor(tripId);
    const d = createExpenseSchema.parse(input);
    const splitIds = [...new Set(d.splitUserIds)];

    const sql = getSql();
    const memberIds = new Set(
      (await sql<{ user_id: string }[]>`
        select user_id from trip_members where trip_id = ${tripId}
      `).map((r) => r.user_id)
    );
    if (!memberIds.has(d.payerId)) throw new ActionFail("Người trả không thuộc chuyến đi");
    if (!splitIds.every((id) => memberIds.has(id))) {
      throw new ActionFail("Có người được chia tiền không thuộc chuyến đi");
    }

    const perPerson = d.amount / splitIds.length;
    const id = await sql.begin(async (tx) => {
      const [expense] = await tx<{ id: string }[]>`
        insert into expenses (trip_id, title, amount, currency, payer_id, category, notes)
        values (${tripId}, ${d.title}, ${d.amount}, ${d.currency}, ${d.payerId},
                ${d.category}, ${d.notes})
        returning id
      `;
      for (const userId of splitIds) {
        await tx`
          insert into expense_splits (expense_id, user_id, amount, is_settled)
          values (${expense.id}, ${userId}, ${perPerson}, false)
        `;
      }
      return expense.id;
    });
    publishTripChange(tripId, "expenses");
    return { id };
  });
}

/** Xóa chi phí: người trả tiền hoặc chủ chuyến. */
export async function deleteExpenseAction(expenseId: string) {
  return runAction(async () => {
    assertUuid(expenseId, "Chi phí");
    const sql = getSql();
    const rows = await sql<{ trip_id: string; payer_id: string }[]>`
      select trip_id, payer_id from expenses where id = ${expenseId}
    `;
    const exp = rows[0];
    if (!exp) throw new ActionFail("Không tìm thấy chi phí", "not_found");
    const { user, role } = await requireTripViewer(exp.trip_id);
    if (exp.payer_id !== user.id && role !== "owner") {
      throw new ActionFail("Chỉ người trả tiền hoặc chủ chuyến mới xóa được", "forbidden");
    }
    await sql`delete from expenses where id = ${expenseId}`; // splits xóa theo cascade
    publishTripChange(exp.trip_id, "expenses");
    return true;
  });
}

/** Đánh dấu đã trả các phần chia (owner/editor của chuyến). */
export async function settleSplitsAction(splitIds: string[]) {
  return runAction(async () => {
    const ids = [...new Set(z.array(z.string()).max(1000).parse(splitIds))];
    if (ids.length === 0) return true;
    if (!ids.every(isUuid)) throw new ActionFail("Danh sách không hợp lệ");

    const sql = getSql();
    const trips = await sql<{ trip_id: string }[]>`
      select distinct e.trip_id
      from expense_splits s join expenses e on e.id = s.expense_id
      where s.id = any(${ids}::uuid[])
    `;
    if (trips.length !== 1) throw new ActionFail("Danh sách không hợp lệ");
    const tripId = trips[0].trip_id;
    const { user } = await requireTripEditor(tripId);

    // Đọc trước khi đổi để biết khoản nào vừa được trả
    await noticePaid(ids, user.id);
    await sql`update expense_splits set is_settled = true where id = any(${ids}::uuid[])`;
    publishTripChange(tripId, "expenses");
    return true;
  });
}
