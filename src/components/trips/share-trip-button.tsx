"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import type { ShareScope } from "@/lib/share-links";

export function ShareTripButton({
  tripId,
  scope = "full",
  label,
  className,
}: {
  tripId: string;
  scope?: ShareScope;
  label?: string;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);

  async function handleShare() {
    try {
      setLoading(true);
      const res = await fetch(`/api/trips/${tripId}/share-link`, {
        method: "POST",
        headers:
          scope === "expenses"
            ? { "Content-Type": "application/json" }
            : undefined,
        body:
          scope === "expenses" ? JSON.stringify({ scope: "expenses" }) : undefined,
      });
      const data = (await res.json()) as { shareUrl?: string; error?: string };

      if (!res.ok || !data.shareUrl) {
        window.alert(data.error ?? "Không tạo được link chia sẻ.");
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(data.shareUrl);
        window.alert(
          scope === "expenses"
            ? "Đã copy link chia sẻ chi phí."
            : "Đã copy link chia sẻ."
        );
        return;
      }

      window.prompt("Sao chép link chia sẻ:", data.shareUrl);
    } catch {
      window.alert("Không tạo được link chia sẻ.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={loading}
      className={
        className ??
        "ml-auto inline-flex items-center gap-1 border-2 border-black bg-white px-3 py-1 text-xs font-black uppercase shadow-[2px_2px_0_0_#000] transition-all hover:translate-x-px hover:translate-y-px hover:shadow-none disabled:opacity-60"
      }
    >
      <Share2 size={12} strokeWidth={2.5} />
      {loading ? "Đang tạo..." : (label ?? "Chia sẻ")}
    </button>
  );
}
