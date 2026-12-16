"use server";

import { z } from "zod";
import { getSql } from "@/lib/server/db";
import { requireTripEditor, requireTripViewer, requireUser } from "@/lib/server/authz";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { publishTripChange } from "@/lib/server/events";
import { getTrip } from "@/lib/server/queries";
import { tripSchema } from "@/lib/validations";
import type { ExpenseMode, Trip } from "@/lib/types/database";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Tạo chuyến đi; người tạo thành owner. */
export async function createTripAction(input: {
  name: string;
  description?: string | null;
  start_date: string;
  end_date: string;
}) {
  return runAction<Trip>(async () => {
    const user = await requireUser();
    const data = tripSchema.parse({ ...input, description: input.description ?? undefined });
    if (!DATE_RE.test(data.start_date) || !DATE_RE.test(data.end_date)) {
      throw new ActionFail("Ngày không hợp lệ");
    }
    if (data.end_date < data.start_date) {
      throw new ActionFail("Ngày kết thúc phải sau ngày bắt đầu");
    }
    return getSql().begin(async (tx) => {
      const [trip] = await tx<Trip[]>`
        insert into trips (name, description, start_date, end_date, created_by)
        values (${data.name}, ${data.description || null}, ${data.start_date},
                ${data.end_date}, ${user.id})
        returning *
      `;
      await tx`
        insert into trip_members (trip_id, user_id, role)
        values (${trip.id}, ${user.id}, 'owner')
      `;
      return trip;
    });
  });
}

/** Thông tin chuyến (thành viên mới xem được). */
export async function getTripAction(tripId: string) {
  return runAction<Trip>(async () => {
    await requireTripViewer(tripId);
    const trip = await getTrip(tripId);
    if (!trip) throw new ActionFail("Không tìm thấy chuyến đi", "not_found");
    return trip;
  });
}

const modeSchema = z.enum(["splitwise", "common_fund"]);

export async function updateTripExpenseModeAction(tripId: string, mode: ExpenseMode) {
  return runAction(async () => {
    await requireTripEditor(tripId);
    const m = modeSchema.parse(mode);
    await getSql()`update trips set expense_mode = ${m} where id = ${tripId}`;
    publishTripChange(tripId, "trip");
    return true;
  });
}

export async function updateTripFundAction(tripId: string, amount: number) {
  return runAction(async () => {
    await requireTripEditor(tripId);
    if (!Number.isFinite(amount) || amount < 0 || amount >= 1e12) {
      throw new ActionFail("Số quỹ không hợp lệ");
    }
    await getSql()`update trips set common_fund_initial = ${amount} where id = ${tripId}`;
    publishTripChange(tripId, "trip");
    return true;
  });
}
