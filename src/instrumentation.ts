/** Chạy một lần khi server khởi động: bật vòng nhắc theo giờ của thông báo đẩy. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;
  try {
    const { startReminderLoop } = await import("@/lib/server/notify");
    startReminderLoop();
  } catch (err) {
    console.warn("[notify] không bật được nhắc theo giờ", err);
  }
}
