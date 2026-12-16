import Link from "next/link";
import { tripPhase, type TripPhase } from "@/lib/utils/trip-countdown";

const TICKS = Array.from({ length: 60 }, (_, i) => i);

/** Mặt số: vạch quay, cung cam càng sát ngày đi càng đầy (mốc 60 ngày) hoặc đầy dần theo số ngày đã đi. */
export function DialFace({ phase: p, caption }: { phase: TripPhase; caption?: string }) {
  const active = p.phase === "active";
  const ratio = active ? p.days / p.length : Math.max(0.04, 1 - Math.min(p.days, 60) / 60);
  return (
    <>
      <svg viewBox="0 0 260 260" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <g className="dial-ticks" stroke="#123640" strokeLinecap="round">
          {TICKS.map((i) => (
            <path
              key={i}
              d={i % 5 ? "M130 12 V17" : "M130 12 V22"}
              strokeOpacity={i % 5 ? 0.28 : 0.6}
              strokeWidth={i % 5 ? 1.5 : 2.5}
              transform={`rotate(${i * 6} 130 130)`}
            />
          ))}
        </g>
        <circle cx="130" cy="130" r="96" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="9" />
        <circle
          cx="130"
          cy="130"
          r="96"
          fill="none"
          stroke="#E85A1E"
          strokeWidth="9"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${ratio * 100} 100`}
          transform="rotate(-90 130 130)"
        />
      </svg>
      <span className="relative flex max-w-[62%] flex-col items-center text-center">
        <span className="text-xs font-medium text-[#123640]/80">
          {active ? "Đang ở ngày" : "Khởi hành sau"}
        </span>
        <span className="brutal-heading text-6xl font-semibold leading-none tabular-nums sm:text-7xl">
          {p.days}
        </span>
        <span className="text-xs font-medium text-[#123640]/80">
          {active ? `trên ${p.length} ngày` : "ngày"}
        </span>
        {caption ? (
          <span className="mt-2 line-clamp-2 text-sm font-semibold leading-tight text-[#123640] group-hover:underline">
            {caption}
          </span>
        ) : null}
      </span>
    </>
  );
}

/** Đồng hồ kính ở trang chủ: đếm ngày tới chuyến gần nhất, bấm để mở chuyến. */
export function TripDial({ id, name, start, end }: { id: string; name: string; start: string; end: string }) {
  return (
    <Link
      href={`/trips/${id}`}
      className="glass-lens group relative grid aspect-square w-60 shrink-0 place-items-center rounded-full sm:w-72"
    >
      <DialFace phase={tripPhase(start, end)} caption={name} />
    </Link>
  );
}
