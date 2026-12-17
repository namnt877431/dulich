import Link from "next/link";
import { format, parseISO } from "date-fns";
import { Plane } from "lucide-react";
import { cn } from "@/lib/utils";
import { tripPhase } from "@/lib/utils/trip-countdown";
import type { TripWithMembers } from "@/lib/types/database";

const WEEKDAYS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function Stop({ date, align }: { date: string; align: "left" | "right" }) {
  const d = parseISO(date);
  return (
    <div className={align === "right" ? "text-right" : undefined}>
      <p className="brutal-heading text-3xl font-semibold leading-none tabular-nums">{format(d, "dd.MM")}</p>
      <p className="mt-1 text-xs text-[#123640]/75">
        {WEEKDAYS[d.getDay()]}, {d.getFullYear()}
      </p>
    </div>
  );
}

/** Vé máy bay bằng kính: thân vé là tên và chặng ngày, cuống vé là người đi và đếm ngược. */
export function TripCard({ trip, index }: { trip: TripWithMembers; index: number }) {
  const p = tripPhase(trip.start_date, trip.end_date);
  return (
    <Link
      href={`/trips/${trip.id}`}
      className={cn("ticket rise-in group flex h-full flex-col", p.phase === "past" && "ticket-used")}
      style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
    >
      <div className="flex flex-1 flex-col p-5 pb-4 sm:p-6 sm:pb-5">
        <h3 className="brutal-heading line-clamp-2 text-xl font-semibold leading-tight">{trip.name}</h3>
        {trip.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-[#123640]/75">{trip.description}</p>
        ) : null}
        <div className="mt-auto flex items-center gap-3 pt-4 sm:pt-6">
          <Stop date={trip.start_date} align="left" />
          <div className="relative flex h-6 flex-1 items-center" aria-hidden="true">
            <span className="h-0 w-full border-t-2 border-dotted border-[#123640]/35" />
            <span className="ticket-plane absolute left-1/2 grid h-7 w-7 -translate-x-1/2 place-items-center rounded-full bg-[#D64C15] text-white">
              <Plane className="h-3.5 w-3.5 rotate-45" strokeWidth={2.25} />
            </span>
          </div>
          <Stop date={trip.end_date} align="right" />
        </div>
      </div>
      <div className="ticket-stub flex h-[72px] items-center justify-between px-6">
        <div className="flex -space-x-2">
          {trip.trip_members.slice(0, 4).map((m) => (
            <span
              key={m.id}
              title={m.profiles.display_name}
              className="grid h-9 w-9 place-items-center rounded-full border-2 border-white/90 bg-[#BFEDE6] text-xs font-semibold text-[#123640]"
            >
              {m.profiles.display_name.charAt(0)}
            </span>
          ))}
          {trip.trip_members.length > 4 ? (
            <span className="grid h-9 w-9 place-items-center rounded-full border-2 border-white/90 bg-white text-xs font-semibold text-[#123640]">
              +{trip.trip_members.length - 4}
            </span>
          ) : null}
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1.5 text-sm font-semibold",
            p.phase === "active" ? "bg-[#D64C15] text-white" : p.phase === "upcoming" ? "bg-[#123640] text-white" : "bg-white/60 text-[#123640]/80"
          )}
        >
          {p.label}
        </span>
      </div>
    </Link>
  );
}
