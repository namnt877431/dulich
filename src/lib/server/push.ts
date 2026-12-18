import "server-only";
import webpush from "web-push";
import { getSql } from "@/lib/server/db";
import type { NotifyKind } from "@/lib/notify-kinds";

/**
 * Gửi thông báo đẩy (Web Push) tới các thiết bị đã bật.
 * Cần VAPID_PUBLIC_KEY và VAPID_PRIVATE_KEY trong .env; thiếu thì không gửi gì.
 */
export type PushMessage = { title: string; body: string; url: string; tag?: string };

let ready: boolean | null = null;

export function pushEnabled(): boolean {
  if (ready !== null) return ready;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (ready = false);
  // Chỉ nhận https: hoặc mailto:; cấu hình sai thì tắt thông báo chứ không làm hỏng cả app
  const site = process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_SITE_URL || "";
  const subject = /^(https:|mailto:)/.test(site) ? site : "https://localhost";
  try {
    webpush.setVapidDetails(subject, pub, priv);
    return (ready = true);
  } catch (err) {
    console.warn("[push] khóa VAPID không hợp lệ, tắt thông báo:", (err as Error).message);
    return (ready = false);
  }
}

/** Gửi cho từng người, bỏ qua người đã tắt loại này. Trả về số thiết bị nhận được. */
export async function sendPush(userIds: string[], kind: NotifyKind | "test", message: PushMessage) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0 || !pushEnabled()) return 0;
  const sql = getSql();
  const subs = await sql<{ endpoint: string; p256dh: string; auth: string }[]>`
    select s.endpoint, s.p256dh, s.auth
    from push_subscriptions s
    left join notify_prefs p on p.user_id = s.user_id
    where s.user_id = any(${ids}::uuid[])
      and not (${kind} = any(coalesce(p.off, '{}')))
  `;
  const payload = JSON.stringify(message);
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 12 * 60 * 60, urgency: "normal", timeout: 10_000 }
        );
        sent++;
        await sql`update push_subscriptions set last_used_at = now() where endpoint = ${s.endpoint}`;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // Thiết bị đã gỡ app hoặc tắt thông báo
        if (status === 404 || status === 410) {
          await sql`delete from push_subscriptions where endpoint = ${s.endpoint}`;
        } else {
          console.warn("[push] gửi lỗi", status ?? (err as Error).message);
        }
      }
    })
  );
  return sent;
}
