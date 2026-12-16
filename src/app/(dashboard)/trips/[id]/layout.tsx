import { notFound } from "next/navigation";
import { requireTripViewer } from "@/lib/server/authz";
import {
  getTrip,
  listExpensesWithSplits,
  listItinerary,
  listMembers,
} from "@/lib/server/queries";
import { TripDataProvider } from "@/components/trips/trip-data";
import { TripTabNav } from "@/components/trips/trip-tab-nav";
import { TripTabPanel } from "@/components/trips/trip-tab-panel";
import { TripTitleSync } from "@/components/trips/trip-title-sync";

/** Đọc toàn bộ dữ liệu chuyến một lần ở đây; các tab lấy qua useTrip(). */
async function loadTrip(id: string) {
  const viewer = await requireTripViewer(id).catch(() => null);
  if (!viewer) return null;
  const [trip, members, items, expenses] = await Promise.all([
    getTrip(id),
    listMembers(id),
    listItinerary(id),
    listExpensesWithSplits(id),
  ]);
  if (!trip) return null;
  return { trip, members, items, expenses, me: viewer.user, fetchedAt: Date.now() };
}

export default async function TripDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const initial = await loadTrip(id);
  if (!initial) notFound();

  return (
    <TripDataProvider key={id} initial={initial}>
      <TripTitleSync name={initial.trip.name} />
      <div className="md:mb-6">
        <TripTabNav tripId={id} />
      </div>
      <TripTabPanel>{children}</TripTabPanel>
    </TripDataProvider>
  );
}
