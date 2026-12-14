import Link from "next/link";
import { format } from "date-fns";
import { Calendar, Users, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TripWithMembers } from "@/lib/types/database";

const ACCENT_COLORS = [
  "border-l-[#2DD4BF]",
  "border-l-[#7DD3FC]",
  "border-l-[#FDBA74]",
];

export function TripCard({
  trip,
  index,
}: {
  trip: TripWithMembers;
  index: number;
}) {
  const accent = ACCENT_COLORS[index % ACCENT_COLORS.length];

  return (
    <Link
      href={`/trips/${trip.id}`}
      className={cn(
        "brutal-card group block border-l-4 transition-all duration-200",
        "hover:-translate-y-0.5 hover:bg-white/70 hover:shadow-[0_18px_40px_-18px_rgba(15,42,51,0.45)]",
        accent
      )}
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="brutal-heading text-lg leading-tight">{trip.name}</h3>
          <ChevronRight
            className="h-5 w-5 shrink-0 opacity-40 transition-all group-hover:translate-x-1 group-hover:opacity-100"
            strokeWidth={2.5}
          />
        </div>

        {trip.description && (
          <p className="mt-1 line-clamp-2 text-sm text-gray-600">
            {trip.description}
          </p>
        )}

        <div className="mt-4 flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" strokeWidth={2.5} />
            <span className="font-bold">
              {format(new Date(trip.start_date), "MMM d")} –{" "}
              {format(new Date(trip.end_date), "MMM d, yyyy")}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <Users className="h-4 w-4" strokeWidth={2.5} />
            <span className="font-bold">{trip.trip_members.length}</span>
          </span>
        </div>

        {trip.trip_members.length > 0 && (
          <div className="mt-3 flex -space-x-2">
            {trip.trip_members.slice(0, 4).map((member) => (
              <div
                key={member.id}
                className="flex h-8 w-8 items-center justify-center border border-white/70 bg-[#5EEAD4]/70 text-xs font-bold rounded-full"
                title={member.profiles.display_name}
              >
                {member.profiles.display_name.charAt(0)}
              </div>
            ))}
            {trip.trip_members.length > 4 && (
              <div className="flex h-8 w-8 items-center justify-center border border-white/70 bg-white/60 text-xs font-bold rounded-full">
                +{trip.trip_members.length - 4}
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
