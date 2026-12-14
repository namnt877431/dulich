"use client";

import { useEffect, useState } from "react";
import { getMeAction } from "@/app/actions/auth";
import type { Profile } from "@/lib/types/database";

interface UseUserReturn {
  /** Người dùng đang đăng nhập (chính là profile). */
  user: Profile | null;
  profile: Profile | null;
  loading: boolean;
}

// Dùng chung giữa các component trong cùng trang, chỉ hỏi server 1 lần.
let cachedUser: Profile | null = null;
let cachePromise: Promise<Profile | null> | null = null;

function loadUser(): Promise<Profile | null> {
  cachePromise ??= getMeAction()
    .then((res) => {
      cachedUser = res.data ?? null;
      return cachedUser;
    })
    .catch(() => null)
    .finally(() => {
      cachePromise = null;
    });
  return cachePromise;
}

export function useUser(): UseUserReturn {
  const [user, setUser] = useState<Profile | null>(cachedUser);
  const [loading, setLoading] = useState(!cachedUser);

  useEffect(() => {
    if (cachedUser) return;
    let alive = true;
    loadUser().then((u) => {
      if (!alive) return;
      setUser(u);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  return { user, profile: user, loading };
}

export function clearUserCache() {
  cachedUser = null;
  cachePromise = null;
}
