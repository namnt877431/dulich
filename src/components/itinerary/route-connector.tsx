"use client";

import { Navigation, Clock, Loader2 } from "lucide-react";
import type { RouteSegment } from "@/lib/services/osrm";
import { formatDistance, formatDuration } from "@/lib/services/osrm";
import type { TimeStatus } from "@/lib/utils/time-status";

const STATUS_LINE_COLORS: Record<TimeStatus, { line: string; bg: string; border: string; text: string }> = {
  upcoming: { line: "border-blue-400", bg: "bg-blue-50", border: "border-blue-300", text: "text-blue-700" },
  active: { line: "border-orange-400", bg: "bg-orange-50", border: "border-orange-300", text: "text-orange-700" },
  past: { line: "border-gray-300", bg: "bg-gray-50", border: "border-gray-300", text: "text-gray-500" },
};

interface RouteConnectorProps {
  route: RouteSegment | null;
  loading: boolean;
  status?: TimeStatus;
}

export function RouteConnector({ route, loading, status = "upcoming" }: RouteConnectorProps) {
  const colors = STATUS_LINE_COLORS[status];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-1">
        <div className={`flex items-center gap-2 text-xs font-bold ${colors.text}`}>
          <div className={`h-px flex-1 border-t-2 border-dashed ${colors.line}`} />
          <Loader2 size={12} strokeWidth={2.5} className="animate-spin" />
          <span>Đang tính...</span>
          <div className={`h-px flex-1 border-t-2 border-dashed ${colors.line}`} />
        </div>
      </div>
    );
  }

  if (!route) return null;

  return (
    <div className="flex items-center gap-1 py-1.5 px-0 sm:gap-2 sm:px-2">
      <div className={`h-px min-w-[1rem] flex-1 border-t-2 border-dashed ${colors.line}`} />
      <div
        className={`inline-flex shrink-0 flex-nowrap items-center gap-2 px-2 py-1 text-[10px] font-bold sm:gap-3 sm:px-3 sm:py-1 sm:text-xs ${colors.bg} border-2 ${colors.border} ${colors.text}`}
      >
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Navigation size={11} strokeWidth={2.5} className="shrink-0" />
          {formatDistance(route.distance)}
        </span>
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <Clock size={11} strokeWidth={2.5} className="shrink-0" />
          {formatDuration(route.duration)}
        </span>
        {route.isFallback ? (
          <span className="whitespace-nowrap text-[9px] font-black uppercase opacity-80">
            Ước lượng
          </span>
        ) : null}
      </div>
      <div className={`h-px min-w-[1rem] flex-1 border-t-2 border-dashed ${colors.line}`} />
    </div>
  );
}
