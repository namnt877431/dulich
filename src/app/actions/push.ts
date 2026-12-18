"use server";

import { z } from "zod";
import { ActionFail, runAction } from "@/lib/server/action-result";
import { requireUser } from "@/lib/server/authz";
import { getSql } from "@/lib/server/db";
import { pushEnabled, sendPush } from "@/lib/server/push";
import { isNotifyKind, type NotifyKind } from "@/lib/notify-kinds";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(1000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Khóa công khai để trình duyệt đăng ký; null khi máy chủ chưa bật thông báo. */
export async function getPushKeyAction() {
  return runAction(async () => {
    await requireUser();
    return pushEnabled() ? process.env.VAPID_PUBLIC_KEY! : null;
  });
}

export async function savePushAction(subscription: unknown) {
  return runAction(async () => {
    const user = await requireUser();
    const s = subscriptionSchema.parse(subscription);
    // Cùng một máy mà đăng nhập tài khoản khác thì thiết bị chuyển sang người mới
    await getSql()`
      insert into push_subscriptions (endpoint, user_id, p256dh, auth)
      values (${s.endpoint}, ${user.id}, ${s.keys.p256dh}, ${s.keys.auth})
      on conflict (endpoint) do update
        set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, last_used_at = now()
    `;
    return true;
  });
}

export async function deletePushAction(endpoint: string) {
  return runAction(async () => {
    const user = await requireUser();
    await getSql()`delete from push_subscriptions where endpoint = ${String(endpoint)} and user_id = ${user.id}`;
    return true;
  });
}

export async function getNotifyOffAction() {
  return runAction<NotifyKind[]>(async () => {
    const user = await requireUser();
    const [row] = await getSql()<{ off: string[] }[]>`select off from notify_prefs where user_id = ${user.id}`;
    return (row?.off ?? []).filter(isNotifyKind);
  });
}

export async function setNotifyOffAction(off: string[]) {
  return runAction(async () => {
    const user = await requireUser();
    const kinds = [...new Set(off)].filter(isNotifyKind);
    await getSql()`
      insert into notify_prefs (user_id, off) values (${user.id}, ${kinds})
      on conflict (user_id) do update set off = excluded.off
    `;
    return true;
  });
}

export async function testPushAction() {
  return runAction(async () => {
    const user = await requireUser();
    const sent = await sendPush([user.id], "test", {
      title: "Du Lịch Zi Zu",
      body: "Thông báo đã bật. Bạn sẽ nhận tin như thế này.",
      url: "/",
      tag: "test",
    });
    if (sent === 0) throw new ActionFail("Chưa gửi được tới máy này. Thử tắt rồi bật lại thông báo.");
    return sent;
  });
}
