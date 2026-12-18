"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, Download, Plane, LogOut } from "lucide-react";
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
import { InstallGuide, useInstallApp } from "@/components/pwa/install-app";
import { forgetThisDevice, NotifySettings } from "@/components/pwa/notify-settings";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useTripTitle } from "@/components/trips/trip-title-context";

export function Navbar() {
  const { tripTitle } = useTripTitle();
  const { user } = useUser();
  const [loggingOut, setLoggingOut] = useState(false);
  const { state, canInstall, install, guideOpen, setGuideOpen } = useInstallApp();

  const [notifyOpen, setNotifyOpen] = useState(false);

  async function handleSignOut() {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      // Máy này thôi nhận thông báo của tài khoản vừa đăng xuất
      await forgetThisDevice();
      const { error } = await signOutAction();
      if (error) throw new Error(error.message);
      clearUserCache();
      // Bản lưu để xem khi mất mạng có dữ liệu chuyến đi: xóa khi đăng xuất
      if ("caches" in window) {
        await Promise.all((await caches.keys()).map((k) => caches.delete(k))).catch(() => {});
      }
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
    <>
      {loggingOut ? (
        <div
          className="animate-brutal-page-overlay fixed inset-0 z-40 flex items-center justify-center bg-[#123640]/25 backdrop-blur-md"
          aria-live="polite"
          aria-busy="true"
        >
          <div className="animate-brutal-page-panel brutal-card flex max-w-xs flex-col items-center gap-4 border border-white/70 p-6 text-center brutal-shadow-lg rounded-xl">
            <div className="rounded-full border border-white/70 bg-[#5EEAD4]/70 p-4 brutal-shadow-lg animate-bounce motion-reduce:animate-none">
              <Plane className="h-9 w-9 text-[#123640]" strokeWidth={2} />
            </div>
            <p className="text-base font-bold text-[#123640]">
              Đang đăng xuất…
            </p>
            <p className="max-w-[260px] text-sm text-[#123640]/75">
              Đang đưa bạn về trang đăng nhập, vui lòng đợi một chút.
            </p>
          </div>
        </div>
      ) : null}
      <nav className="glass-lens sticky top-3 z-30 mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-[76rem] rounded-full px-2 text-[#123640] sm:px-3">
      <div className="mx-auto flex min-h-14 items-center justify-between gap-4 px-1 py-1.5">
        <div className="min-w-0 flex-1">
          <Link
            href="/"
            className="group flex w-fit max-w-full items-center gap-3"
          >
            <span className="flex items-center gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon.svg"
                alt="Du Lịch Zi Zu"
                className="size-10 shrink-0 rounded-full transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
              />
              <span className="brutal-heading hidden whitespace-nowrap text-lg font-semibold sm:inline">
                Du Lịch Zi Zu
              </span>
            </span>
            {tripTitle ? (
              <span className="min-w-0 truncate rounded-full bg-white/55 px-3 py-1 text-sm font-semibold">
                {tripTitle}
              </span>
            ) : null}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Tài khoản" className="grid size-11 cursor-pointer place-items-center rounded-full">
                <Avatar className="border border-white/80 shadow-[0_4px_12px_-4px_rgba(15,42,51,0.35)]">
                  <AvatarFallback className="bg-gradient-to-br from-[#FDE68A] to-[#FDA4AF] text-xs font-bold text-[#123640]">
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
                  <DropdownMenuLabel className="font-semibold text-[#123640]">
                    <div className="flex flex-col">
                      <span className="text-sm">{displayName}</span>
                      <span className="text-xs font-normal normal-case text-gray-500">
                        {user.email}
                      </span>
                    </div>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator className="h-px bg-[#123640]/10" />
                <DropdownMenuGroup>
                  <DropdownMenuItem
                    className="min-h-10 cursor-pointer gap-2 font-medium text-[#123640] hover:bg-white/50"
                    onClick={() => setNotifyOpen(true)}
                  >
                    <Bell className="h-4 w-4" strokeWidth={2} />
                    Thông báo
                  </DropdownMenuItem>
                  {canInstall ? (
                    <DropdownMenuItem
                      className="min-h-10 cursor-pointer gap-2 font-medium text-[#123640] hover:bg-white/50"
                      onClick={install}
                    >
                      <Download className="h-4 w-4" strokeWidth={2} />
                      Cài ứng dụng
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuItem
                    className="cursor-pointer gap-2 font-medium text-[#123640] hover:bg-white/50"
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
      <InstallGuide state={state} open={guideOpen} onOpenChange={setGuideOpen} />
      {notifyOpen ? <NotifySettings open onOpenChange={setNotifyOpen} /> : null}
    </>
  );
}
