import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import Link from "next/link";
import {
  Calendar,
  Users,
  Info,
  Clock,
  MapPin,
  Map,
  DollarSign,
  CreditCard,
  ArrowRight,
  Crown,
  Pencil,
  Eye,
} from "lucide-react";
import type { TripWithMembers, ItineraryItem, Expense } from "@/lib/types/database";
import { getItemTimeStatus, getDayDateLabel, type TimeStatus } from "@/lib/utils/time-status";
import { googleMapsNavigationHref } from "@/lib/utils/google-maps";
import { ShareTripButton } from "@/components/trips/share-trip-button";

const ROLE_META: Record<
  string,
  { label: string; icon: typeof Crown; badge: string; iconColor: string }
> = {
  owner: {
    label: "Chủ",
    icon: Crown,
    badge: "bg-[#FACC15]",
    iconColor: "text-[#D97706]",
  },
  editor: {
    label: "Biên tập",
    icon: Pencil,
    badge: "bg-[#60A5FA]",
    iconColor: "text-[#1D4ED8]",
  },
  viewer: {
    label: "Xem",
    icon: Eye,
    badge: "bg-gray-200",
    iconColor: "text-gray-600",
  },
};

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

function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(amount)) + " ₫";
}

export default async function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [tripRes, itemsRes, expensesRes] = await Promise.all([
    supabase
      .from("trips")
      .select("*, trip_members(*, profiles(*))")
      .eq("id", id)
      .single(),
    supabase
      .from("itinerary_items")
      .select("*")
      .eq("trip_id", id)
      .order("day_number", { ascending: true })
      .order("sort_order", { ascending: true }),
    supabase
      .from("expenses")
      .select("*, profiles!payer_id(display_name)")
      .eq("trip_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!tripRes.data) notFound();

  const trip = tripRes.data as TripWithMembers;
  const items = (itemsRes.data ?? []) as ItineraryItem[];
  const expenses = (expensesRes.data ?? []) as (Expense & { profiles: { display_name: string } })[];

  const itemsByDay: Record<number, ItineraryItem[]> = {};
  for (const item of items) {
    if (!itemsByDay[item.day_number]) itemsByDay[item.day_number] = [];
    itemsByDay[item.day_number].push(item);
  }
  const dayNumbers = Object.keys(itemsByDay).map(Number).sort((a, b) => a - b);

  const pastCount = items.filter(
    (i) => getItemTimeStatus(i.day_number, i.start_time, i.end_time, trip.start_date) === "past"
  ).length;
  const progressPercent = items.length > 0 ? Math.round((pastCount / items.length) * 100) : 0;

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const expensesByCategory: Record<string, number> = {};
  for (const e of expenses) {
    expensesByCategory[e.category] = (expensesByCategory[e.category] ?? 0) + e.amount;
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Overview */}
      <div className="brutal-card space-y-4 p-3 sm:p-5">
        <div className="flex items-center gap-2">
          <Info className="h-5 w-5" strokeWidth={2.5} />
          <h2 className="brutal-heading text-base">TỔNG QUAN</h2>
          <ShareTripButton tripId={id} />
        </div>

        <div className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-black uppercase text-xs tracking-wide text-black shrink-0">
              CHI TIẾT
            </span>
            <span className="font-bold text-gray-700">
              {trip.description || "Chưa có mô tả."}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-black uppercase text-xs tracking-wide text-black shrink-0">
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

          <div className="flex flex-wrap items-start gap-x-2 gap-y-2">
            <span className="inline-flex items-center gap-1 font-black uppercase text-xs tracking-wide text-black shrink-0 pt-0.5">
              <Users className="h-3.5 w-3.5" strokeWidth={2.5} />
              THÀNH VIÊN ({trip.trip_members.length})
            </span>

            <div className="flex flex-wrap gap-2">
              {trip.trip_members.map((member) => {
                const role = ROLE_META[member.role] ?? ROLE_META.viewer;
                const RoleIcon = role.icon;
                return (
                  <span
                    key={member.id}
                    className="inline-flex items-center gap-1.5 border-2 border-black bg-white px-2 py-1"
                  >
                    <span className="flex h-5 w-5 items-center justify-center border border-black bg-[#A3E635] text-[10px] font-black uppercase">
                      {member.profiles.display_name.charAt(0)}
                    </span>
                    <span className="max-w-36 truncate font-black">
                      {member.profiles.display_name}
                    </span>
                    <span
                      title={role.label}
                      className={`inline-flex size-6 shrink-0 items-center justify-center border border-black ${role.badge}`}
                    >
                      <RoleIcon
                        className={`h-3.5 w-3.5 ${role.iconColor}`}
                        strokeWidth={2.5}
                        aria-hidden
                      />
                      <span className="sr-only">{role.label}</span>
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Itinerary section */}
      <div className="brutal-card p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5" strokeWidth={2.5} />
            <h2 className="brutal-heading text-base">LỊCH TRÌNH</h2>
            <span className="text-xs font-bold text-gray-500">({items.length} mục)</span>
          </div>
          <Link
            href={`/trips/${id}/itinerary`}
            className="brutal-btn-lime px-3 py-1 text-xs flex items-center gap-1"
          >
            Xem chi tiết
            <ArrowRight size={12} strokeWidth={2.5} />
          </Link>
        </div>

        {/* Progress bar */}
        {items.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-black uppercase text-gray-500">
                Tiến độ
              </span>
              <span className="text-xs font-black">
                {pastCount}/{items.length} hoạt động ({progressPercent}%)
              </span>
            </div>
            <div className="h-3 w-full border-2 border-black bg-gray-100 overflow-hidden">
              <div
                className="h-full bg-[#A3E635] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {dayNumbers.length === 0 ? (
          <div className="border-2 border-dashed border-gray-300 p-6 text-center">
            <MapPin className="mx-auto mb-2 h-8 w-8 text-gray-300" strokeWidth={2.5} />
            <p className="text-sm font-bold text-gray-400 uppercase">
              Chưa có lịch trình
            </p>
            <Link
              href={`/trips/${id}/itinerary`}
              className="mt-2 inline-block text-xs font-bold text-blue-500 underline"
            >
              Bắt đầu lên kế hoạch
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {dayNumbers.map((day) => {
              const dayItems = itemsByDay[day];
              return (
                <div key={day}>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="brutal-badge bg-[#A3E635] text-black text-xs">
                      NGÀY {day}
                    </span>
                    <span className="text-xs font-bold text-gray-600">
                      {getDayDateLabel(day, trip.start_date)}
                    </span>
                    <span className="text-xs font-bold text-gray-400 ml-auto">
                      {dayItems.length} mục
                    </span>
                  </div>
                  <div className="space-y-1.5 pl-2 border-l-[3px] border-black">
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
                          className="flex items-center gap-2 py-1.5 px-3 bg-gray-50 border border-gray-200 sm:gap-3"
                        >
                          <div className={`w-2 h-2 shrink-0 ${sc.bg}`} />
                          <div className="flex-1 min-w-0">
                            <div
                              className={`text-sm font-bold ${status === "past" ? "line-through text-gray-400" : ""}`}
                            >
                              {item.title}
                            </div>
                            {item.location_name ? (
                              <div className="text-[11px] font-bold text-gray-500 truncate">
                                {item.location_name}
                              </div>
                            ) : null}
                          </div>
                          {item.start_time && (
                            <span className="text-[11px] font-mono text-gray-500 shrink-0">
                              {item.start_time.slice(0, 5)}
                            </span>
                          )}
                          <div className="flex shrink-0 items-center gap-1.5">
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
                            <span className={`brutal-badge text-[9px] py-0 px-1.5 text-black ${sc.bg}`}>
                              {sc.label}
                            </span>
                          </div>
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

      {/* Expenses section */}
      <div className="brutal-card p-3 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" strokeWidth={2.5} />
            <h2 className="brutal-heading text-base">CHI PHÍ</h2>
            <span className="text-xs font-bold text-gray-500">({expenses.length} khoản)</span>
          </div>
          <Link
            href={`/trips/${id}/expenses`}
            className="brutal-btn-orange px-3 py-1 text-xs flex items-center gap-1"
          >
            Xem chi tiết
            <ArrowRight size={12} strokeWidth={2.5} />
          </Link>
        </div>

        {expenses.length === 0 ? (
          <div className="border-2 border-dashed border-gray-300 p-6 text-center">
            <CreditCard className="mx-auto mb-2 h-8 w-8 text-gray-300" strokeWidth={2.5} />
            <p className="text-sm font-bold text-gray-400 uppercase">
              Chưa có chi phí
            </p>
            <Link
              href={`/trips/${id}/expenses`}
              className="mt-2 inline-block text-xs font-bold text-blue-500 underline"
            >
              Thêm chi phí đầu tiên
            </Link>
          </div>
        ) : (
          <div>
            {/* Total + category breakdown */}
            <div className="flex items-center gap-4 mb-4 p-3 bg-[#A3E635] border-2 border-black">
              <div>
                <p className="text-[10px] font-black uppercase text-black/60">Tổng chi phí</p>
                <p className="brutal-heading text-2xl">{formatVND(totalExpenses)}</p>
              </div>
              <div className="ml-auto flex flex-wrap gap-1.5">
                {Object.entries(expensesByCategory).map(([cat, amount]) => (
                  <span key={cat} className="brutal-badge bg-white text-[9px] py-0">
                    {CATEGORY_LABELS[cat] ?? cat}: {formatVND(amount)}
                  </span>
                ))}
              </div>
            </div>

            {/* Recent expenses */}
            <div className="space-y-1.5">
              {expenses.slice(0, 5).map((expense) => (
                <div
                  key={expense.id}
                  className="flex items-center gap-3 py-1.5 px-3 bg-gray-50 border border-gray-200"
                >
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-bold">{expense.title}</span>
                    <span className="ml-2 text-xs text-gray-400">
                      {expense.profiles?.display_name}
                    </span>
                  </div>
                  <span className="font-black text-sm shrink-0">
                    {formatVND(expense.amount)}
                  </span>
                </div>
              ))}
              {expenses.length > 5 && (
                <p className="text-xs text-center text-gray-400 font-bold pt-1">
                  +{expenses.length - 5} khoản khác
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
