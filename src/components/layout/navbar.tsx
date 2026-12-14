"use client";

import { useState } from "react";
import Link from "next/link";
import { Plane, LogOut } from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { clearUserCache, useUser } from "@/lib/hooks/use-user";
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
import { useTripTitle } from "@/components/trips/trip-title-context";

export function Navbar() {
  const { tripTitle } = useTripTitle();
  const { user } = useUser();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleSignOut() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      const { error } = await signOutAction();
      if (error) throw new Error(error.message);
      clearUserCache();
      window.location.href = "/login";
    } catch {
      // Nếu có lỗi, cho phép thử lại
      setLoggingOut(false);
    }
  }

  const displayName =
    user?.display_name ||
    user?.email?.split("@")[0] ||
    "User";

  const initials = displayName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <nav className="glass sticky top-0 z-30 rounded-none border-x-0 border-t-0 border-b border-white/60 text-[#0F2A33]">
      {loggingOut ? (
        <div
          className="animate-brutal-page-overlay fixed inset-0 z-40 flex items-center justify-center bg-[#0F2A33]/25 backdrop-blur-md"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="animate-brutal-page-panel brutal-card flex max-w-xs flex-col items-center gap-4 border border-white/70 p-6 text-center brutal-shadow-lg rounded-xl">
            <div className="rounded-full border border-white/70 bg-[#5EEAD4]/70 p-4 brutal-shadow-lg animate-bounce motion-reduce:animate-none">
              <Plane className="h-9 w-9 text-[#0F2A33]" strokeWidth={2} />
            </div>
            <p className="text-base font-bold text-[#0F2A33]">
              Đang đăng xuất…
            </p>
            <p className="max-w-[260px] text-sm text-[#0F2A33]/75">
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
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#5EEAD4] to-[#7DD3FC] shadow-[0_6px_16px_-6px_rgba(14,116,144,0.6)]">
                <Plane className="h-4 w-4 text-[#0F2A33]" strokeWidth={2.25} />
              </span>
              <span className="text-lg font-extrabold tracking-tight">
                Du Lịch Zi Zu
              </span>
            </span>
            {tripTitle ? (
              <span className="truncate pl-0 text-sm font-medium text-[#0E7490] sm:pl-10">
                {tripTitle}
              </span>
            ) : null}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-3 pt-1">
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger className="cursor-pointer outline-none">
                <Avatar className="border border-white/80 shadow-[0_4px_12px_-4px_rgba(15,42,51,0.35)]">
                  <AvatarFallback className="bg-gradient-to-br from-[#FDE68A] to-[#FDA4AF] text-xs font-bold text-[#0F2A33]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="glass w-56 brutal-shadow"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="font-semibold text-[#0F2A33]">
                    <div className="flex flex-col">
                      <span className="text-sm">{displayName}</span>
                      <span className="text-xs font-normal normal-case text-gray-500">
                        {user.email}
                      </span>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator className="h-px bg-[#0F2A33]/10" />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    className="cursor-pointer gap-2 font-medium text-[#0F2A33] hover:bg-white/50"
                    onClick={handleSignOut}
                  >
                    <LogOut className="h-4 w-4" strokeWidth={2} />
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
