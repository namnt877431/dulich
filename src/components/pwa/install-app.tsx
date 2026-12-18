"use client";

import { useState, useSyncExternalStore } from "react";
import { Download, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { readInstallState, subscribeInstallState, type InstallState } from "@/lib/pwa-install";

const DISMISS_KEY = "dulich:install-dismissed";

const STEPS: Record<Exclude<InstallState, "installed" | "prompt">, string[]> = {
  ios: [
    "Bấm nút Chia sẻ (ô vuông có mũi tên lên). Nếu không thấy, bấm nút ba chấm cạnh thanh địa chỉ trước.",
    "Kéo xuống, chọn “Thêm vào MH chính”.",
    "Bấm “Thêm”, rồi mở app từ màn hình chính.",
  ],
  android: [
    "Bấm nút ba chấm ở góc trình duyệt.",
    "Chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.",
    "Mở app từ màn hình chính.",
  ],
  desktop: [
    "Mở trang này bằng Chrome hoặc Edge.",
    "Bấm biểu tượng cài đặt ở cuối thanh địa chỉ, hoặc tìm mục cài ứng dụng trong menu ba chấm.",
  ],
  inapp: [
    "Trang đang mở bên trong một ứng dụng khác nên chưa cài được.",
    "Bấm nút ba chấm, chọn mở bằng trình duyệt (Safari hoặc Chrome).",
    "Ở trình duyệt đó, bấm “Cài ứng dụng” lần nữa.",
  ],
};

/** `null` khi chưa biết (lúc render trên máy chủ). */
export function useInstallApp() {
  const state = useSyncExternalStore<InstallState | null>(
    subscribeInstallState,
    readInstallState,
    () => null
  );
  const [guideOpen, setGuideOpen] = useState(false);

  async function install() {
    const event = window.__installPrompt;
    if (!event) {
      setGuideOpen(true);
      return;
    }
    // Mỗi sự kiện chỉ hỏi được một lần
    window.__installPrompt = null;
    await event.prompt();
  }

  return { state, canInstall: state !== null && state !== "installed", install, guideOpen, setGuideOpen };
}

export function InstallGuide({
  state,
  open,
  onOpenChange,
}: {
  state: InstallState | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!state || state === "installed" || state === "prompt") return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon.svg" alt="" className="mb-2 size-16" />
          <DialogTitle>Cài Du Lịch Zi Zu</DialogTitle>
          <DialogDescription className="text-[#123640]/80">
            Mở nhanh từ màn hình chính, không có thanh địa chỉ.
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-3">
          {STEPS[state].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#D64C15] text-sm font-semibold text-white">
                {i + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        {state === "ios" ? (
          <p className="rounded-2xl bg-[#FFE9C7] px-4 py-3 text-sm">
            Lần đầu mở app, iPhone cần bạn đăng nhập lại một lần. Sau đó app tự nhớ.
          </p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

/** Nút chữ ở trang đăng nhập: cài trước rồi đăng nhập trong app. */
export function InstallLink() {
  const { state, canInstall, install, guideOpen, setGuideOpen } = useInstallApp();
  if (!canInstall) return null;
  return (
    <>
      <button
        type="button"
        onClick={install}
        className="mx-auto flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors hover:bg-white/50"
      >
        <Download className="size-4" strokeWidth={2} aria-hidden />
        Cài ứng dụng
      </button>
      <InstallGuide state={state} open={guideOpen} onOpenChange={setGuideOpen} />
    </>
  );
}

export function subscribeInstallDismissed(onChange: () => void) {
  addEventListener(DISMISS_KEY, onChange);
  return () => removeEventListener(DISMISS_KEY, onChange);
}

export function readInstallDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/** Lời mời cài ở trang chủ, đóng một lần là thôi. Sau đó vẫn cài được từ menu tài khoản. */
export function InstallBanner() {
  const { state, canInstall, install, guideOpen, setGuideOpen } = useInstallApp();
  const dismissed = useSyncExternalStore(subscribeInstallDismissed, readInstallDismissed, () => true);
  // Máy tính không có nút cài sẵn thì không mời, vì chưa chắc trình duyệt hỗ trợ
  if (!canInstall || dismissed || state === "desktop") return null;

  return (
    <section
      aria-label="Cài ứng dụng"
      className="brutal-card mb-6 flex items-center gap-3 p-3 sm:mx-auto sm:max-w-xl sm:gap-4 sm:p-4"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon.svg" alt="" className="size-12 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">Cài lên màn hình chính</p>
        <p className="mt-0.5 text-sm text-[#123640]/80">Mở nhanh, không cần đăng nhập lại</p>
      </div>
      <button type="button" onClick={install} className="brutal-btn-lime min-h-11 shrink-0 px-5 text-sm">
        Cài
      </button>
      <button
        type="button"
        aria-label="Ẩn lời mời cài ứng dụng"
        onClick={() => {
          try {
            localStorage.setItem(DISMISS_KEY, "1");
          } catch {
            // Trình duyệt chặn lưu trữ: lần sau sẽ hiện lại
          }
          dispatchEvent(new Event(DISMISS_KEY));
        }}
        className="-ml-1 grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/60"
      >
        <X className="size-4" strokeWidth={2} aria-hidden />
      </button>
      <InstallGuide state={state} open={guideOpen} onOpenChange={setGuideOpen} />
    </section>
  );
}
