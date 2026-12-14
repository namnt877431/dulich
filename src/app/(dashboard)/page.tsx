import { getCurrentUser } from "@/lib/server/session";
import { listTripsForUser } from "@/lib/server/queries";
import { TripCard } from "@/components/trips/trip-card";
import { CreateTripDialog } from "@/components/trips/create-trip-dialog";
import { MapPin } from "lucide-react";
import type { TripWithMembers } from "@/lib/types/database";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const trips: TripWithMembers[] = user ? await listTripsForUser(user.id) : [];

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <h1 className="brutal-heading text-4xl">Chuyến đi của bạn</h1>
        <CreateTripDialog />
      </div>

      {trips.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {trips.map((trip, index) => (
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
