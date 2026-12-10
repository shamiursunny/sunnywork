import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";

async function handle(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET || "";
  if (!secret) return Response.json({ ok: false, error: "CRON_SECRET is not configured." }, { status: 503 });
  const provided = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const expected = Buffer.from(secret);
  const actual = Buffer.from(provided);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const { getSql } = await import("@/lib/db");
  const { runDueSchedules } = await import("@/lib/make/schedules.server");
  const summary = await runDueSchedules(await getSql());
  return Response.json({ ok: true, at: new Date().toISOString(), ...summary });
}

export const Route = createFileRoute("/api/cron/schedules")({
  server: {
    handlers: {
      GET: async ({ request }) => handle(request),
      POST: async ({ request }) => handle(request),
    },
  },
});
