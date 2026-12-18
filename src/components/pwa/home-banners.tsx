"use client";

import { useSyncExternalStore } from "react";
import {
  InstallBanner,
  readInstallDismissed,
  subscribeInstallDismissed,
  useInstallApp,
} from "@/components/pwa/install-app";
import { NotifyBanner } from "@/components/pwa/notify-settings";

/** Mỗi lần chỉ mời một việc: chưa cài thì mời cài, cài rồi (hoặc đã bỏ qua) mới mời bật thông báo. */
export function HomeBanners() {
  const { state, canInstall } = useInstallApp();
  const installDismissed = useSyncExternalStore(subscribeInstallDismissed, readInstallDismissed, () => true);
  const installShown = canInstall && !installDismissed && state !== "desktop";
  return (
    <>
      <InstallBanner />
      <NotifyBanner hidden={state === null || installShown} />
    </>
  );
}
