"use server";

import { z } from "zod";
import { getSql } from "@/lib/server/db";
import { assertUuid, isUuid, requireTripEditor, requireTripViewer } from "@/lib/server/authz";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { publishTripChange } from "@/lib/server/events";
import { listItinerary } from "@/lib/server/queries";
import { itineraryItemSchema, type ItineraryItemInput } from "@/lib/validations";
import type { ItineraryItem } from "@/lib/types/database";

const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

function normalizeTimes(data: ItineraryItemInput) {
  const t = (v: string | null | undefined) => (v && TIME_RE.test(v) ? v : null);
  return { start_time: t(data.start_time), end_time: t(data.end_time) };
}

async function tripIdOfItem(itemId: string): Promise<string> {
  assertUuid(itemId, "Mục lịch trình");
  const rows = await getSql()<{ trip_id: string }[]>`
    select trip_id from itinerary_items where id = ${itemId}
  `;
  if (!rows[0]) throw new ActionFail("Không tìm thấy mục lịch trình", "not_found");
  return rows[0].trip_id;
}

export async function listItineraryAction(tripId: string) {
  return runAction<ItineraryItem[]>(async () => {
    await requireTripViewer(tripId);
    return listItinerary(tripId);
  });
}

export async function createItineraryItemAction(tripId: string, input: ItineraryItemInput) {
  return runAction<ItineraryItem>(async () => {
    await requireTripEditor(tripId);
    const d = itineraryItemSchema.parse(input);
    const { start_time, end_time } = normalizeTimes(d);
    const [item] = await getSql()<ItineraryItem[]>`
      insert into itinerary_items (
        trip_id, day_number, sort_order, title, description, location_name,
        latitude, longitude, google_maps_url, start_time, end_time, category
      ) values (
        ${tripId}, ${d.day_number}, ${d.sort_order}, ${d.title}, ${d.description ?? null},
        ${d.location_name ?? null}, ${d.latitude ?? null}, ${d.longitude ?? null},
        ${d.google_maps_url ?? null}, ${start_time}, ${end_time}, ${d.category}
      )
      returning *
    `;
    publishTripChange(tripId, "itinerary");
    return item;
  });
}

export async function updateItineraryItemAction(itemId: string, input: ItineraryItemInput) {
  return runAction<ItineraryItem>(async () => {
    const tripId = await tripIdOfItem(itemId);
    await requireTripEditor(tripId);
    const d = itineraryItemSchema.parse(input);
    const { start_time, end_time } = normalizeTimes(d);
    const [item] = await getSql()<ItineraryItem[]>`
      update itinerary_items set
        day_number = ${d.day_number}, sort_order = ${d.sort_order}, title = ${d.title},
        description = ${d.description ?? null}, location_name = ${d.location_name ?? null},
        latitude = ${d.latitude ?? null}, longitude = ${d.longitude ?? null},
        google_maps_url = ${d.google_maps_url ?? null},
        start_time = ${start_time}, end_time = ${end_time}, category = ${d.category}
      where id = ${itemId}
      returning *
    `;
    publishTripChange(tripId, "itinerary");
    return item;
  });
}

export async function deleteItineraryItemAction(itemId: string) {
  return runAction(async () => {
    const tripId = await tripIdOfItem(itemId);
    await requireTripEditor(tripId);
    await getSql()`delete from itinerary_items where id = ${itemId}`;
    publishTripChange(tripId, "itinerary");
    return true;
  });
}

const reorderSchema = z.array(z.string()).max(500);

/** Sắp lại thứ tự trong một ngày: sort_order = vị trí trong mảng. */
export async function reorderItineraryDayAction(tripId: string, orderedIds: string[]) {
  return runAction(async () => {
    await requireTripEditor(tripId);
    const ids = reorderSchema.parse(orderedIds);
    if (!ids.every(isUuid)) throw new ActionFail("Danh sách không hợp lệ");
    await getSql().begin(async (tx) => {
      for (let i = 0; i < ids.length; i++) {
        await tx`
          update itinerary_items set sort_order = ${i}
          where id = ${ids[i]} and trip_id = ${tripId}
        `;
      }
    });
    publishTripChange(tripId, "itinerary");
    return true;
  });
}

/** Kéo một mục sang ngày khác. */
export async function moveItineraryItemToDayAction(itemId: string, dayNumber: number) {
  return runAction(async () => {
    const tripId = await tripIdOfItem(itemId);
    await requireTripEditor(tripId);
    const day = z.number().int().positive().max(1000).parse(dayNumber);
    await getSql()`update itinerary_items set day_number = ${day} where id = ${itemId}`;
    publishTripChange(tripId, "itinerary");
    return true;
  });
}
