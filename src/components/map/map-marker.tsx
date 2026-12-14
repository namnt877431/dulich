"use client";

import L from "leaflet";
import { getStatusColor, type TimeStatus } from "@/lib/utils/time-status";

export { type TimeStatus, getCategoryColor, getStatusColor, getItemTimeStatus } from "@/lib/utils/time-status";

const STATUS_BORDER: Record<TimeStatus, string> = {
  upcoming: "#ffffff",
  active: "#ffffff",
  past: "#6B7280",
};

export function createBrutalMarkerIcon(
  index: number,
  category: string,
  status: TimeStatus = "upcoming"
): L.DivIcon {
  const bgColor = getStatusColor(status);
  const borderColor = STATUS_BORDER[status];
  const textColor = status === "past" ? "#fff" : "#0F2A33";
  const shadowColor = status === "past" ? "rgba(15,42,51,0.18)" : "rgba(15,42,51,0.35)";
  const opacity = status === "past" ? "0.7" : "1";

  return L.divIcon({
    className: "",
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
    html: `
      <div style="
        width: 36px;
        height: 36px;
        background: ${bgColor};
        border: 3px solid ${borderColor};
        border-radius: 9999px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        font-size: 14px;
        color: ${textColor};
        box-shadow: 0 6px 16px -4px ${shadowColor};
        position: relative;
        opacity: ${opacity};
      ">
        ${index}
        <div style="
          position: absolute;
          bottom: -9px;
          left: 50%;
          transform: translateX(-50%);
          width: 0;
          height: 0;
          border-left: 8px solid transparent;
          border-right: 8px solid transparent;
          border-top: 8px solid ${borderColor};
        "></div>
      </div>
    `,
  });
}
