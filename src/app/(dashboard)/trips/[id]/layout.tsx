import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
  const supabase = await createClient();

  const { data: trip } = await supabase
    .from("trips")
    .select("id, name")
    .eq("id", id)
    .single();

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
