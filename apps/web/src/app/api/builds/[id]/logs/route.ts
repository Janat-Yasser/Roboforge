// Copyright (c) 2026 Janat Yasser. All rights reserved.
import { requireUser } from "@/server/auth";
import { errorResponse } from "@/server/http";
import { getBuild, logsAfter } from "@/server/services/builds";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events: streams build log lines and status/step updates until the build finishes.
 * Events: `log` {id, stream, line}; `build` {status, steps, artifactKey}; `end`.
 * Log events carry their id, so a reconnecting EventSource resumes where it stopped.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let user;
  try {
    user = await requireUser();
    await getBuild(user, id);
  } catch (e) {
    return errorResponse(e);
  }
  const encoder = new TextEncoder();
  const resumeFrom = Number(req.headers.get("last-event-id") ?? new URL(req.url).searchParams.get("after") ?? 0);
  let cursor = Number.isSafeInteger(resumeFrom) && resumeFrom > 0 ? resumeFrom : 0;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown, eventId?: number) =>
        controller.enqueue(encoder.encode(`${eventId === undefined ? "" : `id: ${eventId}\n`}event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      let lastState = "";
      try {
        for (let i = 0; i < 60 * 30 * 2 && !req.signal.aborted; i++) {
          // Status first: the worker writes its last lines before the final status, so reading in
          // this order cannot miss them.
          const b = await getBuild(user!, id);
          const lines = await logsAfter(id, cursor);
          for (const l of lines) {
            send("log", l, l.id);
            cursor = l.id;
          }
          const state = JSON.stringify([b.status, b.steps, b.artifactKey]);
          if (state !== lastState) {
            send("build", { status: b.status, steps: b.steps, artifactKey: b.artifactKey, error: b.error });
            lastState = state;
          }
          if (["succeeded", "failed", "canceled"].includes(b.status) && lines.length === 0) {
            send("end", {});
            break;
          }
          await new Promise((r) => setTimeout(r, 500));
        }
      } catch (e) {
        if (!req.signal.aborted) console.error("[api] build log stream failed", e);
      }
      try {
        controller.close();
      } catch {
        // The client already disconnected.
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}
