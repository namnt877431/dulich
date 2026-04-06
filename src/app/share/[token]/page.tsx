import { format } from "date-fns";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  Check,
  Clock,
  CreditCard,
  DollarSign,
  Info,
  Map,
  MapPin,
  Users,
} from "lucide-react";
import { verifyShareToken } from "@/lib/share-links";
import { createAdminClient } from "@/lib/supabase/admin";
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

const CATEGORY_LABELS: Record<string, string> = {
  transport: "Di chuyển",
  accommodation: "Chỗ ở",
  activity: "Hoạt động",
  food: "Ẩm thực",
  shopping: "Mua sắm",
  other: "Khác",
};

function formatVND(amount: number) {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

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

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const expensesByCategory: Record<string, number> = {};
  for (const e of expenses) {
    expensesByCategory[e.category] = (expensesByCategory[e.category] ?? 0) + e.amount;
  }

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
        <div className="brutal-card p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <Users className="h-5 w-5" strokeWidth={2.5} />
            <h2 className="brutal-heading text-base">AI TRẢ AI</h2>
            <span className="text-xs font-bold text-gray-500">(Splitwise)</span>
          </div>
          <p className="mb-3 text-xs font-bold text-gray-600">
            Tính từ từng bill rồi <strong>bù trừ hai chiều trong từng cặp người</strong>; chỉ phần chia{" "}
            <strong>chưa</strong> đánh dấu đã thanh toán. Không gộp nợ sang người thứ ba — chỉ trừ
            nợ Nam↔Hisam với nhau, v.v.
          </p>
          {shareSettlements.length === 0 ? (
            <div className="border-2 border-dashed border-green-600 bg-green-50 p-5 text-center">
              <Check
                className="mx-auto mb-2 size-8 text-green-700"
                strokeWidth={2.5}
              />
              <p className="brutal-heading text-base text-green-800">
                KHÔNG CÒN KHOẢN CẦN TRẢ
              </p>
              <p className="mt-1 text-xs font-bold text-green-900/80">
                Mọi người đã cân bằng hoặc đã ghi nhận thanh toán.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {shareSettlements.map((s, idx) => (
                <div
                  key={`${s.from.id}-${s.to.id}-${idx}`}
                  className="border-l-[6px] border-l-red-500 brutal-card p-3 sm:p-4"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div className="flex min-w-0 w-full items-center gap-1.5 sm:flex-1 sm:gap-2">
                      <span className="flex size-6 shrink-0 items-center justify-center border-2 border-black bg-red-100 text-[10px] font-black">
                        {getInitials(s.from.display_name)}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-black text-xs sm:text-sm">
                        {s.from.display_name}
                      </span>
                      <ArrowRight
                        className="size-4 shrink-0 text-gray-600 sm:size-5"
                        strokeWidth={2.5}
                      />
                      <span className="flex size-6 shrink-0 items-center justify-center border-2 border-black bg-green-100 text-[10px] font-black">
                        {getInitials(s.to.display_name)}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-black text-xs sm:text-sm">
                        {s.to.display_name}
                      </span>
                    </div>
                    <div className="flex w-full justify-end sm:w-auto sm:shrink-0">
                      <span className="brutal-heading text-base text-red-600 sm:text-lg">
                        {formatVND(s.amount)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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

      <div className="brutal-card p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <DollarSign className="h-5 w-5" strokeWidth={2.5} />
          <h2 className="brutal-heading text-base">CHI PHÍ</h2>
          <span className="text-xs font-bold text-gray-500">({expenses.length} khoản)</span>
        </div>
        {expenses.length === 0 ? (
          <div className="border-2 border-dashed border-gray-300 p-6 text-center">
            <CreditCard className="mx-auto mb-2 h-8 w-8 text-gray-300" strokeWidth={2.5} />
            <p className="text-sm font-bold text-gray-400 uppercase">Chưa có chi phí</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-4 border-2 border-black bg-[#A3E635] p-3">
              <div>
                <p className="text-[10px] font-black uppercase text-black/60">Tổng chi phí</p>
                <p className="brutal-heading text-2xl">{formatVND(totalExpenses)}</p>
              </div>
              <div className="ml-auto flex flex-wrap gap-1.5">
                {Object.entries(expensesByCategory).map(([cat, amount]) => (
                  <span key={cat} className="brutal-badge bg-white py-0 text-[9px]">
                    {CATEGORY_LABELS[cat] ?? cat}: {formatVND(amount)}
                  </span>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              {expenses.map((expense) => (
                <div
                  key={expense.id}
                  className="flex items-center gap-3 border border-gray-200 bg-gray-50 px-3 py-1.5"
                >
                  <span className="min-w-0 flex-1 text-sm font-bold">{expense.title}</span>
                  <span className="shrink-0 text-sm font-black">{formatVND(expense.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
