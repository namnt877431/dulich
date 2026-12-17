/** Sự kiện của Chrome/Edge, chưa có trong kiểu DOM chuẩn. */
export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
  }
}

export const INSTALL_CHANGE = "dulich:install";

/** Trình duyệt có thể báo "cài được" trước khi React chạy, nên bắt sự kiện ngay từ HTML. */
export const INSTALL_CAPTURE_SCRIPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__installPrompt=e;dispatchEvent(new Event("${INSTALL_CHANGE}"))});addEventListener("appinstalled",function(){window.__installPrompt=null;dispatchEvent(new Event("${INSTALL_CHANGE}"))});`;

/**
 * installed: đang chạy dạng ứng dụng. prompt: trình duyệt cho cài bằng một nút bấm.
 * ios / android / desktop: phải tự thêm bằng menu trình duyệt.
 * inapp: trình duyệt trong Zalo, Facebook... không cài được.
 */
export type InstallState = "installed" | "prompt" | "ios" | "android" | "desktop" | "inapp";

export function readInstallState(): InstallState {
  const standalone =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (window.__installPrompt) return "prompt";
  const ua = navigator.userAgent;
  if (/Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|; wv\)/i.test(ua)) return "inapp";
  // iPad mới tự nhận là máy Mac
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return /Android/.test(ua) ? "android" : "desktop";
}

export function subscribeInstallState(onChange: () => void) {
  const mode = matchMedia("(display-mode: standalone)");
  addEventListener(INSTALL_CHANGE, onChange);
  mode.addEventListener("change", onChange);
  return () => {
    removeEventListener(INSTALL_CHANGE, onChange);
    mode.removeEventListener("change", onChange);
  };
}
