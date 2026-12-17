import { BayScene } from "@/components/scene/bay-scene";
import { format } from "date-fns";
import { notFound } from "next/navigation";
import { Calendar, Clock, Info, Map, MapPin } from "lucide-react";
import { verifyShareToken } from "@/lib/share-links";
import {
  getTrip,
  listExpensesWithSplits,
  listItinerary,
  listMembers,
} from "@/lib/server/queries";
import {
  ShareAiTraAiSection,
  ShareChiPhiSection,
} from "@/components/share/share-trip-expense-panels";
import { formatVND } from "@/lib/utils/money";
import { getDayDateLabel, getItemTimeStatus, type TimeStatus } from "@/lib/utils/time-status";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { computeSplitwiseSettlements } from "@/lib/utils/splitwise-settlements";
import type { ItineraryItem } from "@/lib/types/database";

const STATUS_CONFIG: Record<TimeStatus, { bg: string; label: string }> = {
  upcoming: { bg: "bg-[#7DD3FC]/70", label: "Chưa đi" },
  active: { bg: "bg-[#FDBA74]/70", label: "Đang diễn ra" },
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

  const scope = payload.scope ?? "full";

  const trip = await getTrip(payload.tripId);
  if (!trip) notFound();

  const [items, members, expenses] = await Promise.all([
    scope === "full" ? listItinerary(payload.tripId) : Promise.resolve([]),
    listMembers(payload.tripId),
    listExpensesWithSplits(payload.tripId),
  ]);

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

  const fund = Number(trip.common_fund_initial ?? 0);
  const fundLeft = fund - expenses.reduce((sum, e) => sum + e.amount, 0);
  const fundText =
    fund > 0
      ? `Quỹ chung, ${fundLeft < 0 ? "thiếu" : "còn"} ${formatVND(Math.abs(fundLeft))} trên ${formatVND(fund)} đã góp`
      : "Quỹ chung";

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:py-10">
      <BayScene />
      <div className="brutal-card space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5" strokeWidth={2.5} />
          <h1 className="brutal-heading text-base">
            {scope === "expenses" ? "Chia sẻ chi phí" : "Chia sẻ chuyến đi"}
          </h1>
          <span className="ml-auto brutal-badge bg-white/70 text-[10px]">Chỉ xem</span>
        </div>
        <h2 className="brutal-heading text-2xl">{trip.name}</h2>
        {scope === "expenses" ? (
          <p className="text-xs font-bold text-gray-700">
            Kiểu chi phí:{" "}
            {trip.expense_mode === "common_fund" ? fundText : "Chia từng khoản"}
          </p>
        ) : (
          <p className="text-sm font-bold text-gray-700">
            {trip.description || "Chưa có mô tả."}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-bold text-xs">
            <Calendar className="h-3.5 w-3.5" strokeWidth={2.5} />
            Thời gian
          </span>
          <span className="brutal-badge bg-[#5EEAD4]/70">
            {format(new Date(trip.start_date + "T00:00:00"), "dd/MM/yyyy")}
          </span>
          <span className="font-bold">→</span>
          <span className="brutal-badge bg-[#7DD3FC]/70">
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
            <h2 className="brutal-heading text-base">Lịch trình</h2>
            <span className="text-xs font-bold text-gray-500">({items.length} mục)</span>
          </div>
          {dayNumbers.length === 0 ? (
            <div className="border border-dashed border-gray-300 p-6 text-center rounded-xl">
              <MapPin className="mx-auto mb-2 h-8 w-8 text-gray-300" strokeWidth={2.5} />
              <p className="text-sm font-bold text-gray-400">Chưa có lịch trình</p>
            </div>
          ) : (
            <div className="space-y-4">
              {dayNumbers.map((day) => {
                const dayItems = itemsByDay[day];
                return (
                  <div key={day}>
                    <div className="mb-2 flex items-center gap-2 flex-wrap">
                      <span className="brutal-badge bg-[#5EEAD4]/70 text-[#123640] text-xs">Ngày {day}</span>
                      <span className="text-xs font-bold text-gray-600">
                        {getDayDateLabel(day, trip.start_date)}
                      </span>
                    </div>
                    <div className="space-y-1.5 border-l border-white/70 pl-2">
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
                            className="flex items-center gap-2 border border-gray-200 bg-white/40 px-3 py-1.5 sm:gap-3 rounded-lg"
                          >
                            <div className={`h-2.5 w-2.5 shrink-0 rounded-full ${sc.bg}`} />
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
                                className="inline-flex size-7 items-center justify-center border border-white/70 bg-[#5EEAD4]/70 text-[#123640] transition-all duration-100 rounded-full"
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
