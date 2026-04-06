import { format } from "date-fns";
import { notFound } from "next/navigation";
import { Calendar, Clock, Info, Map, MapPin } from "lucide-react";
import { verifyShareToken } from "@/lib/share-links";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ShareAiTraAiSection,
  ShareChiPhiSection,
} from "@/components/share/share-trip-expense-panels";
import { getDayDateLabel, getItemTimeStatus, type TimeStatus } from "@/lib/utils/time-status";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { computeSplitwiseSettlements } from "@/lib/utils/splitwise-settlements";
import type {
  ExpenseWithSplits,
  ItineraryItem,
  Profile,
  Trip,
  TripMember,
} from "@/lib/types/database";

const STATUS_CONFIG: Record<TimeStatus, { bg: string; label: string }> = {
  upcoming: { bg: "bg-[#60A5FA]", label: "Chưa đi" },
  active: { bg: "bg-[#FB923C]", label: "Đang diễn ra" },
  past: { bg: "bg-gray-400", label: "Đã đi" },
};

export default async function SharedTripPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const payload = verifyShareToken(token);
  if (!payload) notFound();

  const supabase = createAdminClient();
  if (!supabase) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="brutal-card space-y-3 p-5">
          <h1 className="brutal-heading text-xl">Không mở được link chia sẻ</h1>
          <p className="text-sm font-bold text-gray-700">
            Server chưa cấu hình biến `SUPABASE_SERVICE_ROLE_KEY`.
          </p>
          <p className="text-xs font-bold text-gray-500">
            Thêm biến môi trường này rồi khởi động lại ứng dụng để trang chia sẻ hoạt động.
          </p>
        </div>
      </div>
    );
  }

  const scope = payload.scope ?? "full";

  const tripRes = await supabase
    .from("trips")
    .select("*")
    .eq("id", payload.tripId)
    .single();

  if (!tripRes.data) notFound();

  const trip = tripRes.data as Trip;

  let items: ItineraryItem[] = [];
  if (scope === "full") {
    const itemsRes = await supabase
      .from("itinerary_items")
      .select("*")
      .eq("trip_id", payload.tripId)
      .order("day_number", { ascending: true })
      .order("sort_order", { ascending: true });
    items = (itemsRes.data ?? []) as ItineraryItem[];
  }

  const [membersRes, expensesRes] = await Promise.all([
    supabase
      .from("trip_members")
      .select("*, profiles(*)")
      .eq("trip_id", payload.tripId),
    supabase
      .from("expenses")
      .select(
        `
        *,
        profiles!payer_id(*),
        expense_splits(*, profiles(*))
      `
      )
      .eq("trip_id", payload.tripId)
      .order("created_at", { ascending: false }),
  ]);

  const members = (membersRes.data ?? []) as (TripMember & { profiles: Profile })[];
  const expenses = (expensesRes.data ?? []) as unknown as ExpenseWithSplits[];

  const itemsByDay: Record<number, ItineraryItem[]> = {};
  for (const item of items) {
    if (!itemsByDay[item.day_number]) itemsByDay[item.day_number] = [];
    itemsByDay[item.day_number].push(item);
  }
  const dayNumbers = Object.keys(itemsByDay).map(Number).sort((a, b) => a - b);

  const shareSettlements =
    trip.expense_mode === "splitwise" && members.length > 0 && expenses.length > 0
      ? computeSplitwiseSettlements(expenses, members)
      : [];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6 sm:py-10">
      <div className="brutal-card space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5" strokeWidth={2.5} />
          <h1 className="brutal-heading text-base">
            {scope === "expenses" ? "CHIA SẺ CHI PHÍ" : "CHIA SẺ CHUYẾN ĐI"}
          </h1>
          <span className="ml-auto brutal-badge bg-white text-[10px]">CHỈ XEM</span>
        </div>
        <h2 className="brutal-heading text-2xl">{trip.name}</h2>
        {scope === "expenses" ? (
          <p className="text-xs font-black uppercase text-gray-700">
            Kiểu chi phí:{" "}
            {trip.expense_mode === "common_fund" ? "Quỹ chung" : "Splitwise"}
          </p>
        ) : (
          <p className="text-sm font-bold text-gray-700">
            {trip.description || "Chưa có mô tả."}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-black uppercase text-xs">
            <Calendar className="h-3.5 w-3.5" strokeWidth={2.5} />
            THỜI GIAN
          </span>
          <span className="brutal-badge bg-[#A3E635]">
            {format(new Date(trip.start_date + "T00:00:00"), "dd/MM/yyyy")}
          </span>
          <span className="font-black">→</span>
          <span className="brutal-badge bg-[#60A5FA]">
            {format(new Date(trip.end_date + "T00:00:00"), "dd/MM/yyyy")}
          </span>
        </div>
      </div>

      {trip.expense_mode === "splitwise" &&
      members.length > 0 &&
      expenses.length > 0 ? (
        <ShareAiTraAiSection
          members={members}
          expenses={expenses}
          settlements={shareSettlements}
        />
      ) : null}

      {scope === "full" ? (
        <div className="brutal-card p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2">
            <Clock className="h-5 w-5" strokeWidth={2.5} />
            <h2 className="brutal-heading text-base">LỊCH TRÌNH</h2>
            <span className="text-xs font-bold text-gray-500">({items.length} mục)</span>
          </div>
          {dayNumbers.length === 0 ? (
            <div className="border-2 border-dashed border-gray-300 p-6 text-center">
              <MapPin className="mx-auto mb-2 h-8 w-8 text-gray-300" strokeWidth={2.5} />
              <p className="text-sm font-bold text-gray-400 uppercase">Chưa có lịch trình</p>
            </div>
          ) : (
            <div className="space-y-4">
              {dayNumbers.map((day) => {
                const dayItems = itemsByDay[day];
                return (
                  <div key={day}>
                    <div className="mb-2 flex items-center gap-2 flex-wrap">
                      <span className="brutal-badge bg-[#A3E635] text-black text-xs">NGÀY {day}</span>
                      <span className="text-xs font-bold text-gray-600">
                        {getDayDateLabel(day, trip.start_date)}
                      </span>
                    </div>
                    <div className="space-y-1.5 border-l-[3px] border-black pl-2">
                      {dayItems.map((item) => {
                        const status = getItemTimeStatus(
                          item.day_number,
                          item.start_time,
                          item.end_time,
                          trip.start_date
                        );
                        const sc = STATUS_CONFIG[status];
                        const navHref = googleMapsNavigationHref(
                          item.google_maps_url,
                          item.latitude,
                          item.longitude
                        );

                        return (
                          <div
                            key={item.id}
                            className="flex items-center gap-2 border border-gray-200 bg-gray-50 px-3 py-1.5 sm:gap-3"
                          >
                            <div className={`h-2 w-2 shrink-0 ${sc.bg}`} />
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm font-bold ${status === "past" ? "line-through text-gray-400" : ""}`}
                              >
                                {item.title}
                              </div>
                              {item.location_name ? (
                                <div className="truncate text-[11px] font-bold text-gray-500">
                                  {item.location_name}
                                </div>
                              ) : null}
                            </div>
                            {item.start_time && (
                              <span className="shrink-0 font-mono text-[11px] text-gray-500">
                                {item.start_time.slice(0, 5)}
                              </span>
                            )}
                            {navHref ? (
                              <a
                                href={navHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex size-7 items-center justify-center border-2 border-black bg-green-500 text-black shadow-[2px_2px_0_0_#000] transition-all duration-100 hover:translate-x-px hover:translate-y-px hover:shadow-none"
                                aria-label="Chỉ đường trên Google Maps"
                              >
                                <Map size={12} strokeWidth={2.5} />
                              </a>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      <ShareChiPhiSection expenses={expenses} members={members} />
    </div>
  );
}
