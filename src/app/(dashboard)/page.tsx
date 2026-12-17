import { getCurrentUser } from "@/lib/server/session";
import { listTripsForUser } from "@/lib/server/queries";
import { TripCard } from "@/components/trips/trip-card";
import { CreateTripDialog } from "@/components/trips/create-trip-dialog";
import { TripDial } from "@/components/trips/trip-dial";
import { tripPhase } from "@/lib/utils/trip-countdown";
import { InstallBanner } from "@/components/pwa/install-app";
import { MapPin } from "lucide-react";
import type { TripWithMembers } from "@/lib/types/database";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const trips: TripWithMembers[] = user ? await listTripsForUser(user.id) : [];

  // Chuyến đang đi, nếu không có thì chuyến sắp tới gần nhất
  const next = trips
    .filter((t) => tripPhase(t.start_date, t.end_date).phase !== "past")
    .sort((a, b) => a.start_date.localeCompare(b.start_date))[0];

  // Đang đi trước, rồi sắp tới (gần nhất trước), cuối cùng là đã về (mới nhất trước)
  const rank = { active: 0, upcoming: 1, past: 2 } as const;
  const ordered = [...trips].sort((a, b) => {
    const pa = tripPhase(a.start_date, a.end_date).phase;
    const pb = tripPhase(b.start_date, b.end_date).phase;
    if (pa !== pb) return rank[pa] - rank[pb];
    return pa === "past"
      ? b.start_date.localeCompare(a.start_date)
      : a.start_date.localeCompare(b.start_date);
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4 sm:mb-10 sm:gap-8 sm:py-6">
        <div className="min-w-0">
          <h1 className="brutal-heading text-4xl font-semibold leading-[1.04] sm:text-5xl lg:text-7xl">
            Chuyến đi
            <br />
            của bạn
          </h1>
          <div className="mt-4 flex sm:mt-6">
            <CreateTripDialog />
          </div>
        </div>
        {next ? (
          <TripDial id={next.id} name={next.name} start={next.start_date} end={next.end_date} />
        ) : null}
      </div>

      <InstallBanner />

      {trips.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {ordered.map((trip, index) => (
            <TripCard key={trip.id} trip={trip} index={index} />
          ))}
        </div>
      ) : (
        <div className="brutal-card flex flex-col items-center justify-center p-8 text-center sm:p-12">
          <MapPin className="mb-4 size-10 text-[#B93C0A]" strokeWidth={1.8} aria-hidden />
          <h2 className="brutal-heading text-2xl">Chưa có chuyến đi nào</h2>
          <p className="mt-2 max-w-md text-[#123640]/80">
            Tạo chuyến đầu tiên, rồi mời cả nhóm vào cùng lên lịch trình.
          </p>
        </div>
      )}
    </div>
  );
}
