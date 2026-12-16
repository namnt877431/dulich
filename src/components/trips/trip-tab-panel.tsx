"use client";

import { useSelectedLayoutSegment } from "next/navigation";

/** Nội dung tab nhích lên nhẹ khi đổi tab. Chỉ dùng transform: opacity ở lớp cha làm kính mất độ mờ. */
export function TripTabPanel({ children }: { children: React.ReactNode }) {
  const segment = useSelectedLayoutSegment();
  return (
    <div key={segment ?? "overview"} className="tab-in">
      {children}
    </div>
  );
}
