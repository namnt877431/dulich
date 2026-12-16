import { getCurrentUser } from "@/lib/server/session";
import { listTripsForUser } from "@/lib/server/queries";
import { TripCard } from "@/components/trips/trip-card";
import { CreateTripDialog } from "@/components/trips/create-trip-dialog";
import { TripDial } from "@/components/trips/trip-dial";
import { tripPhase } from "@/lib/utils/trip-countdown";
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
      <div className="mb-10 flex flex-col items-center gap-8 py-4 sm:flex-row sm:justify-between sm:py-8">
        <div className="text-center sm:text-left">
          <h1 className="brutal-heading text-5xl font-semibold leading-[1.02] lg:text-7xl">
            Chuyến đi
            <br />
            của bạn
          </h1>
          <div className="mt-6 flex justify-center sm:justify-start">
            <CreateTripDialog />
          </div>
        </div>
        {next ? (
          <TripDial id={next.id} name={next.name} start={next.start_date} end={next.end_date} />
        ) : null}
      </div>

      {trips.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {ordered.map((trip, index) => (
            <TripCard key={trip.id} trip={trip} index={index} />
          ))}
        </div>
      ) : (
        <div className="brutal-card flex flex-col items-center justify-center p-12 text-center">
          <div className="mb-6 border border-white/70 bg-[#FDE68A]/70 p-6 brutal-shadow-lg rounded-xl">
            <MapPin className="h-16 w-16" strokeWidth={2.5} />
          </div>
          <h2 className="brutal-heading text-2xl mb-2">Chưa có chuyến đi nào!</h2>
          <p className="mb-6 max-w-md text-lg text-gray-600">
            Hành trình bắt đầu từ đây. Tạo chuyến đi đầu tiên và lên kế hoạch
            cho điều tuyệt vời.
          </p>
          <CreateTripDialog />
        </div>
      )}
    </div>
  );
}
