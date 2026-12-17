"use server";

import { z } from "zod";
import { getSql } from "@/lib/server/db";
import { requireTripEditor, requireTripViewer, requireUser } from "@/lib/server/authz";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { publishTripChange } from "@/lib/server/events";
import { getTrip } from "@/lib/server/queries";
import { daysBetween, tripDatesError } from "@/lib/utils/trip-dates";
import { tripSchema } from "@/lib/validations";
import { addDaysToKey } from "@/lib/utils/vn-time";
import type { ExpenseMode, Trip } from "@/lib/types/database";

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
    const dateError = tripDatesError(data.start_date, data.end_date);
    if (dateError) throw new ActionFail(dateError);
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

/**
 * Sửa tên, mô tả, ngày đi và ngày về.
 * Mục lịch trình lưu theo "ngày thứ mấy", nên đổi ngày đi là cả lịch trình dời theo.
 * `keepItemDates`: giữ nguyên ngày trên lịch của từng mục; mục rơi trước ngày đi mới dồn vào ngày 1.
 */
export async function updateTripAction(
  tripId: string,
  input: {
    name: string;
    description?: string | null;
    start_date: string;
    end_date: string;
    keepItemDates?: boolean;
  }
) {
  return runAction<Trip>(async () => {
    await requireTripEditor(tripId);
    const data = tripSchema.parse({ ...input, description: input.description ?? undefined });
    const dateError = tripDatesError(data.start_date, data.end_date);
    if (dateError) throw new ActionFail(dateError);
    const trip = await getSql().begin(async (tx) => {
      const [before] = await tx<{ start_date: string }[]>`
        select start_date from trips where id = ${tripId} for update
      `;
      if (!before) throw new ActionFail("Không tìm thấy chuyến đi", "not_found");
      const shift = daysBetween(data.start_date, before.start_date);
      if (input.keepItemDates === true && shift !== 0) {
        await tx`
          update itinerary_items set day_number = greatest(1, day_number + ${shift})
          where trip_id = ${tripId}
        `;
      }
      const [row] = await tx<Trip[]>`
        update trips set name = ${data.name}, description = ${data.description || null},
          start_date = ${data.start_date}, end_date = ${data.end_date}
        where id = ${tripId}
        returning *
      `;
      return row;
    });
    publishTripChange(tripId, "trip");
    publishTripChange(tripId, "itinerary");
    return trip;
  });
}

/** Thêm một ngày vào cuối chuyến. `lastDay`: số ngày đang hiện trên lịch trình. */
export async function extendTripAction(tripId: string, lastDay: number) {
  return runAction<Trip>(async () => {
    await requireTripEditor(tripId);
    const trip = await getTrip(tripId);
    if (!trip) throw new ActionFail("Không tìm thấy chuyến đi", "not_found");
    const days = z.number().int().min(1).parse(lastDay);
    const end = addDaysToKey(trip.start_date, days);
    const dateError = tripDatesError(trip.start_date, end);
    if (dateError) throw new ActionFail(dateError);
    const [row] = await getSql()<Trip[]>`
      update trips set end_date = ${end} where id = ${tripId} returning *
    `;
    publishTripChange(tripId, "trip");
    return row;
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

/** Cộng ngay trong database: hai người góp cùng lúc không ghi đè nhau. */
export async function addToTripFundAction(tripId: string, amount: number) {
  return runAction(async () => {
    await requireTripEditor(tripId);
    if (!Number.isFinite(amount) || amount <= 0) throw new ActionFail("Số tiền góp không hợp lệ");
    const rows = await getSql()`
      update trips set common_fund_initial = common_fund_initial + ${amount}
      where id = ${tripId} and common_fund_initial + ${amount} < 1e12
      returning id
    `;
    if (rows.length === 0) throw new ActionFail("Số tiền góp quá lớn");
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
