import { SECURITY_TXT, shieldDecision } from "../../scripts/request-shield.mjs";

interface ShieldEvent {
  url: URL;
  req: { method?: string; headers: Headers };
}

export default function shieldMiddleware(event: ShieldEvent, next: () => unknown) {
  if (event.url.pathname === "/.well-known/security.txt" && (event.req.method ?? "GET").toUpperCase() === "GET") {
    return new Response(SECURITY_TXT, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }
  const forwarded = event.req.headers.get("x-forwarded-for") ?? "";
  const decision = shieldDecision({
    pathname: event.url.pathname,
    method: event.req.method,
    contentLength: event.req.headers.get("content-length") ?? "",
    ip: forwarded.split(",")[0]?.trim() || "unknown",
  });
  if (!decision) return next();
  const headers = new Headers({ "cache-control": "private, no-store" });
  if (decision.status === 429) headers.set("retry-after", "60");
  return Response.json({ ok: false, error: decision.error }, { status: decision.status, headers });
}
