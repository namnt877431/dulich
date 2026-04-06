import { createClient } from "@/lib/supabase/server";
import { TripCard } from "@/components/trips/trip-card";
import { CreateTripDialog } from "@/components/trips/create-trip-dialog";
import { MapPin } from "lucide-react";
import type { TripWithMembers } from "@/lib/types/database";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let trips: TripWithMembers[] = [];

  if (user) {
    const { data } = await supabase
      .from("trips")
      .select(
        `
        *,
        trip_members (
          *,
          profiles (*)
        )
      `
      )
      .order("created_at", { ascending: false });

    trips = (data as TripWithMembers[]) ?? [];
  }

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <h1 className="brutal-heading text-4xl">CHUYẾN ĐI CỦA BẠN</h1>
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
          <div className="mb-6 border-[3px] border-black bg-[#FACC15] p-6 brutal-shadow-lg">
            <MapPin className="h-16 w-16" strokeWidth={2.5} />
          </div>
          <h2 className="brutal-heading text-2xl mb-2">CHƯA CÓ CHUYẾN ĐI NÀO!</h2>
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
