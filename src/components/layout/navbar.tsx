"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plane, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { useTripTitle } from "@/components/trips/trip-title-context";

export function Navbar() {
  const { tripTitle } = useTripTitle();
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
  }, []);

  async function handleSignOut() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      window.location.href = "/login";
    } catch {
      // Nếu có lỗi, cho phép thử lại
      setLoggingOut(false);
    }
  }

  const displayName =
    user?.user_metadata?.display_name ||
    user?.email?.split("@")[0] ||
    "User";

  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <nav className="relative border-b-[3px] border-black bg-black text-white">
      {loggingOut ? (
        <div
          className="animate-brutal-page-overlay fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="animate-brutal-page-panel brutal-card flex max-w-xs flex-col items-center gap-4 border-[3px] border-black bg-[#FEF9C3] p-6 text-center brutal-shadow-lg">
            <div className="border-[3px] border-black bg-[#A3E635] p-4 brutal-shadow-lg animate-bounce">
              <Plane className="h-9 w-9 text-black" strokeWidth={2.5} />
            </div>
            <p className="text-base font-black uppercase text-black">
              Đang đăng xuất…
            </p>
            <p className="max-w-[260px] text-sm font-bold text-gray-800">
              Đang đưa bạn về trang đăng nhập, vui lòng đợi một chút.
            </p>
          </div>
        </div>
      ) : null}
      <div className="mx-auto flex min-h-14 max-w-7xl items-start justify-between gap-4 px-2 py-2 sm:py-2.5">
        <div className="min-w-0 flex-1">
          <Link
            href="/"
            className="group flex w-fit max-w-full flex-col gap-0.5"
          >
            <span className="flex items-center gap-2">
              <Plane
                className="h-6 w-6 shrink-0 text-[#A3E635]"
                strokeWidth={2.5}
              />
              <span className="text-xl font-black uppercase tracking-tight">
                DU LỊCH ZI ZU
              </span>
            </span>
            {tripTitle ? (
              <span className="truncate pl-0 text-sm font-black uppercase tracking-wide text-[#A3E635] sm:pl-8">
                {tripTitle}
              </span>
            ) : null}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-3 pt-1">
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger className="cursor-pointer outline-none">
                <Avatar className="border-2 border-white">
                  <AvatarFallback className="bg-[#A3E635] text-xs font-black text-black">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="w-56 border-[3px] border-black bg-white brutal-shadow"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-black uppercase text-black">
                    <div className="flex flex-col">
                      <span className="text-sm">{displayName}</span>
                      <span className="text-xs font-normal normal-case text-gray-500">
                        {user.email}
                      </span>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator className="bg-black h-[2px]" />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    className="cursor-pointer gap-2 font-bold text-black hover:bg-[#F3F4F6]"
                    onClick={handleSignOut}
                  >
                    <LogOut className="h-4 w-4" strokeWidth={2.5} />
                    Đăng xuất
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </nav>
  );
}
