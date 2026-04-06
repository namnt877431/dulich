"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types/database";
import type { User } from "@supabase/supabase-js";

interface UseUserReturn {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
}

let cachedUser: User | null = null;
let cachedProfile: Profile | null = null;
let cachePromise: Promise<void> | null = null;

export function useUser(): UseUserReturn {
  const [user, setUser] = useState<User | null>(cachedUser);
  const [profile, setProfile] = useState<Profile | null>(cachedProfile);
  const [loading, setLoading] = useState(!cachedUser);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    if (cachedUser && cachedProfile) {
      setUser(cachedUser);
      setProfile(cachedProfile);
      setLoading(false);
      return;
    }

    function applyCache() {
      if (!mountedRef.current) return;
      setUser(cachedUser);
      setProfile(cachedProfile);
      setLoading(false);
    }

    if (cachePromise) {
      cachePromise.then(applyCache);
      return;
    }

    const supabase = createClient();

    cachePromise = (async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        cachedUser = null;
        cachedProfile = null;
        return;
      }

      cachedUser = authUser;

      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", authUser.id)
        .single();

      cachedProfile = profileData;
    })();

    cachePromise.then(() => {
      cachePromise = null;
      applyCache();
    });

    return () => {
      mountedRef.current = false;
    };
  }, []);

  return { user, profile, loading };
}

export function clearUserCache() {
  cachedUser = null;
  cachedProfile = null;
  cachePromise = null;
}
