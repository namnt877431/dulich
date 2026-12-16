import { AuthzError, requireTripViewer } from "@/lib/server/authz";
import { subscribeTrip } from "@/lib/server/events";

/**
 * Server-Sent Events: báo cho trình duyệt khi dữ liệu chuyến đi thay đổi.
 * Chỉ gửi tên phần thay đổi ("itinerary", "expenses", ...); trình duyệt tự tải lại.
 */
export const dynamic = "force-dynamic";

const HEARTBEAT_MS = 25_000;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: tripId } = await params;
  try {
    await requireTripViewer(tripId);
  } catch (err) {
    const status =
      err instanceof AuthzError && err.code === "unauthorized" ? 401 : 404;
    return new Response(null, { status });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      send("retry: 3000\n\n");
      send(`event: ready\ndata: {}\n\n`);

      const unsubscribe = subscribeTrip(tripId, (topic) => {
        send(`data: ${JSON.stringify({ topic })}\n\n`);
      });
      const heartbeat = setInterval(() => send(": ping\n\n"), HEARTBEAT_MS);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // đã đóng
        }
        cleanup = () => {};
      };
      req.signal.addEventListener("abort", () => cleanup());
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
