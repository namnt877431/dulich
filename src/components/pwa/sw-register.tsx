"use client";

import { useEffect } from "react";

export function SWRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Register after first mount to avoid impacting SSR.
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => {
        // Ignore registration errors (permissions, browser support, etc.)
      });
  }, []);

  return null;
}

