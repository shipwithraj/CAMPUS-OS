import { getSession } from "@/lib/auth";
import { bus, type BusMessage } from "@/lib/bus";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Server-Sent Events channel: delivers broadcast, role-scoped and user-scoped messages. */
export async function GET(req: Request) {
  const session = await getSession(req);
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const onMessage = (msg: BusMessage) => {
        if (msg.userId && msg.userId !== session?.id) return;
        if (msg.roles && (!session || !msg.roles.includes(session.role))) return;
        send(`event: message\ndata: ${JSON.stringify(msg)}\n\n`);
      };
      bus.on("message", onMessage);
      const ping = setInterval(() => send(`: ping\n\n`), 20_000);
      cleanup = () => {
        clearInterval(ping);
        bus.off("message", onMessage);
      };
      send(`event: ready\ndata: ${JSON.stringify({ userId: session?.id ?? null })}\n\n`);
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
