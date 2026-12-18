"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, X } from "lucide-react";
import {
  deletePushAction,
  getNotifyOffAction,
  getPushKeyAction,
  savePushAction,
  setNotifyOffAction,
  testPushAction,
} from "@/app/actions/push";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/form-kit";
import { NOTIFY_KINDS, type NotifyKind } from "@/lib/notify-kinds";
import { readInstallState } from "@/lib/pwa-install";
import { cn } from "@/lib/utils";

/**
 * loading: đang kiểm tra. unsupported: trình duyệt không hỗ trợ.
 * needs-install: iPhone chỉ nhận thông báo khi đã cài app. denied: người dùng đã chặn.
 */
export type PushState = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";

const DISMISS_KEY = "dulich:notify-dismissed";

function keyBytes(base64: string) {
  const raw = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ?? navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
}

function supported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** Gỡ thông báo của máy này khỏi tài khoản, gọi lúc đăng xuất. */
export async function forgetThisDevice() {
  try {
    if (!supported()) return;
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (!sub) return;
    await deletePushAction(sub.endpoint);
    await sub.unsubscribe();
  } catch {
    // Đăng xuất vẫn tiếp tục
  }
}

export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      let next: PushState;
      if (!supported()) {
        next = readInstallState() === "ios" ? "needs-install" : "unsupported";
      } else if (Notification.permission === "denied") {
        next = "denied";
      } else {
        const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
        // Báo lại máy chủ phòng khi máy này vừa đổi tài khoản
        if (sub && Notification.permission === "granted") void savePushAction(sub.toJSON());
        next = sub && Notification.permission === "granted" ? "on" : "off";
      }
      if (alive) setState(next);
    })().catch(() => alive && setState("off"));
    return () => {
      alive = false;
    };
  }, []);

  const enable = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        return false;
      }
      const { data: key, error: keyError } = await getPushKeyAction();
      if (keyError) throw new Error(keyError.message);
      if (!key) throw new Error("Máy chủ chưa bật thông báo.");
      const reg = await registration();
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
      const { error: saveError } = await savePushAction(sub.toJSON());
      if (saveError) throw new Error(saveError.message);
      setState("on");
      return true;
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Chưa bật được thông báo. Thử lại sau.");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setError("");
    setBusy(true);
    await forgetThisDevice();
    setState("off");
    setBusy(false);
  }, []);

  return { state, error, busy, enable, disable, setError };
}

const HOW_TO_ALLOW: Record<string, string> = {
  ios: "Vào Cài đặt của iPhone, chọn Thông báo, tìm Du Lịch Zi Zu và bật Cho phép thông báo.",
  other: "Bấm biểu tượng bên trái thanh địa chỉ (hoặc giữ biểu tượng app, chọn Thông tin ứng dụng), mở Thông báo và chọn Cho phép.",
};

export function NotifySettings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Thông báo</DialogTitle>
          <DialogDescription>Cài đặt riêng cho máy này và tài khoản của bạn.</DialogDescription>
        </DialogHeader>
        <NotifyPanel />
      </DialogContent>
    </Dialog>
  );
}

function NotifyPanel() {
  const { state, error, busy, enable, disable, setError } = usePush();
  const [off, setOff] = useState<NotifyKind[] | null>(null);
  const [tested, setTested] = useState("");

  useEffect(() => {
    if (state !== "on") return;
    let alive = true;
    void getNotifyOffAction().then(({ data }) => alive && setOff(data ?? []));
    return () => {
      alive = false;
    };
  }, [state]);

  async function toggle(kind: NotifyKind) {
    if (!off) return;
    const next = off.includes(kind) ? off.filter((k) => k !== kind) : [...off, kind];
    setOff(next);
    const { error } = await setNotifyOffAction(next);
    if (error) {
      setOff(off);
      setError(error.message);
    }
  }

  if (state === "loading") return <p className="text-sm text-[#123640]/80">Đang kiểm tra</p>;
  if (state === "unsupported") {
    return <p className="text-sm">Trình duyệt này chưa hỗ trợ thông báo. Thử mở bằng Chrome, Edge hoặc Safari mới.</p>;
  }
  if (state === "needs-install") {
    return (
      <p className="text-sm">
        Trên iPhone, thông báo chỉ hoạt động khi đã cài app: mở trang bằng Safari, bấm Chia sẻ, chọn “Thêm vào
        MH chính”, rồi mở app từ màn hình chính và bật thông báo ở đây. Cần iOS 16.4 trở lên.
      </p>
    );
  }
  if (state === "denied") {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-semibold">Thông báo đang bị chặn trên máy này.</p>
        <p>{HOW_TO_ALLOW[readInstallState() === "ios" ? "ios" : "other"]}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {state === "off" ? (
        <>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {NOTIFY_KINDS.map((k) => (
              <li key={k.id}>{k.label}</li>
            ))}
          </ul>
          <button
            type="button"
            disabled={busy}
            onClick={() => void enable()}
            className="brutal-btn-lime min-h-12 w-full gap-2 px-5 disabled:opacity-60"
          >
            <Bell className="size-4" strokeWidth={2} aria-hidden />
            {busy ? "Đang bật" : "Bật thông báo"}
          </button>
        </>
      ) : (
        <>
          <fieldset className="space-y-1">
            <legend className="mb-1 text-sm font-semibold">Nhận những tin này</legend>
            {NOTIFY_KINDS.map((k) => {
              const on = !!off && !off.includes(k.id);
              return (
                <label key={k.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-1">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{k.label}</span>
                    <span className="block text-xs text-[#123640]/80">{k.hint}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={on}
                    disabled={!off}
                    onChange={() => void toggle(k.id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "relative h-7 w-12 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#D64C15]",
                      on ? "bg-[#D64C15]" : "bg-[#123640]/20"
                    )}
                  >
                    <span
                      className={cn(
                        "absolute top-1 size-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none",
                        on ? "left-6" : "left-1"
                      )}
                    />
                  </span>
                </label>
              );
            })}
          </fieldset>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                setTested("");
                const { error } = await testPushAction();
                if (error) setError(error.message);
                else setTested("Đã gửi, xem thanh thông báo của máy.");
              }}
              className="brutal-btn min-h-11 flex-1 px-4 text-sm"
            >
              Gửi thử
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void disable()}
              className="brutal-btn min-h-11 flex-1 gap-1.5 px-4 text-sm disabled:opacity-60"
            >
              <BellOff className="size-4" strokeWidth={2} aria-hidden />
              Tắt trên máy này
            </button>
          </div>
          {tested ? (
            <p role="status" className="text-sm text-[#0B6E63]">
              {tested}
            </p>
          ) : null}
        </>
      )}
      <FormAlert>{error}</FormAlert>
    </div>
  );
}

function subscribeDismissed(onChange: () => void) {
  addEventListener(DISMISS_KEY, onChange);
  return () => removeEventListener(DISMISS_KEY, onChange);
}
function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/** Lời mời bật thông báo ở trang chủ, chỉ hiện khi máy nhận được và người dùng chưa trả lời. */
export function NotifyBanner({ hidden }: { hidden?: boolean }) {
  const { state, busy, enable, error } = usePush();
  const dismissed = useSyncExternalStore(subscribeDismissed, readDismissed, () => true);
  const askable = state === "off" && typeof Notification !== "undefined" && Notification.permission === "default";
  if (hidden || dismissed || (!askable && !error)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Lần sau sẽ hiện lại
    }
    dispatchEvent(new Event(DISMISS_KEY));
  };

  return (
    <section
      aria-label="Bật thông báo"
      className="brutal-card mb-6 flex items-center gap-3 p-3 sm:mx-auto sm:max-w-xl sm:gap-4 sm:p-4"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#FFD9B8]">
        <Bell className="size-5" strokeWidth={2} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-tight">Bật thông báo</p>
        <p className="mt-0.5 text-sm text-[#123640]/80">
          {error || "Nhắc trước chuyến đi, lưu ý mới, tiền cần trả"}
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if (await enable()) dismiss();
        }}
        className="brutal-btn-lime min-h-11 shrink-0 px-5 text-sm disabled:opacity-60"
      >
        Bật
      </button>
      <button
        type="button"
        aria-label="Ẩn lời mời bật thông báo"
        onClick={dismiss}
        className="-ml-1 grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/60"
      >
        <X className="size-4" strokeWidth={2} aria-hidden />
      </button>
    </section>
  );
}
