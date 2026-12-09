import { cacheHeaders, HSTS, PRODUCTION_CSP, SECURITY_HEADERS } from "../../scripts/cache-policy.mjs";
import { shieldDecision } from "../../scripts/request-shield.mjs";

interface CacheEvent {
  url: URL;
  req: { method?: string; headers: Headers };
}

function copyHeaders(response: Response): Headers {
  const headers = new Headers(response.headers);
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  if (cookies.length > 1) {
    headers.delete("set-cookie");
    for (const cookie of cookies) headers.append("set-cookie", cookie);
  }
  return headers;
}

function addVary(headers: Headers, value: string) {
  const current = headers.get("vary");
  if (!current) {
    headers.set("vary", value);
    return;
  }
  const has = current.split(",").some((part) => part.trim().toLowerCase() === value.toLowerCase());
  if (!has) headers.set("vary", `${current}, ${value}`);
}

function applySecurity(headers: Headers, https: boolean) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  headers.set("content-security-policy", PRODUCTION_CSP);
  if (https) headers.set("strict-transport-security", HSTS);
}

function respond(response: Response, headers: Headers, https: boolean): Response {
  applySecurity(headers, https);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default async function cacheMiddleware(event: CacheEvent, next: () => unknown | Promise<unknown>) {
  const method = (event.req.method ?? "GET").toUpperCase();
  const https = (event.req.headers.get("x-forwarded-proto") ?? "").split(",")[0]?.trim() === "https";
  const ip = (event.req.headers.get("x-forwarded-for") ?? "local").split(",")[0]?.trim() || "local";
  const decision = shieldDecision({
    pathname: event.url.pathname,
    method,
    contentLength: event.req.headers.get("content-length") ?? "",
    ip,
  });
  if (decision) {
    const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" });
    if (decision.status === 429) headers.set("retry-after", "60");
    applySecurity(headers, https);
    return new Response(JSON.stringify({ ok: false, error: decision.error }), { status: decision.status, headers });
  }
  const result = await next();
  if (!(result instanceof Response)) return result;
  if (result.headers.get("cache-control")?.includes("no-store")) {
    const headers = copyHeaders(result);
    return respond(result, headers, https);
  }
  const headers = copyHeaders(result);
  if (result.status >= 400) {
    headers.set("cache-control", "private, no-store");
    headers.set("cdn-cache-control", "no-store");
    headers.set("vercel-cdn-cache-control", "no-store");
    return respond(result, headers, https);
  }
  const planned = cacheHeaders(event.url.pathname, {
    cookie: event.req.headers.get("cookie") ?? "",
    method: event.req.method,
    search: event.url.search,
  });
  if (!planned) return respond(result, headers, https);
  headers.set("cache-control", planned["cache-control"]);
  if (planned["cdn-cache-control"]) headers.set("cdn-cache-control", planned["cdn-cache-control"]);
  if (planned["vercel-cdn-cache-control"]) headers.set("vercel-cdn-cache-control", planned["vercel-cdn-cache-control"]);
  if (planned.vary) addVary(headers, planned.vary);
  return respond(result, headers, https);
}
