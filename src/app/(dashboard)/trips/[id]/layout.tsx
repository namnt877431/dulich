import { notFound } from "next/navigation";
import { requireTripViewer } from "@/lib/server/authz";
import { getTrip } from "@/lib/server/queries";
import { TripTabNav } from "@/components/trips/trip-tab-nav";
import { TripTitleSync } from "@/components/trips/trip-title-sync";

export default async function TripDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const allowed = await requireTripViewer(id).then(
    () => true,
    () => false
  );
  const trip = allowed ? await getTrip(id) : null;

  if (!trip) notFound();

  return (
    <div>
      <TripTitleSync name={trip.name} />

      <div className="mb-4">
        <TripTabNav tripId={trip.id} />
      </div>

      {children}
    </div>
  );
}
