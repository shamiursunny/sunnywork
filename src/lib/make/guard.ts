const buckets = new Map<string, number[]>();

/** True when this key has already been seen `limit` times inside the window. */
export function tooMany(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return true;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 4000) {
    const oldest = buckets.keys().next().value;
    if (oldest) buckets.delete(oldest);
  }
  return false;
}

export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (/^[\w.:]+$/.test(forwarded) && forwarded.length < 80) return forwarded;
  return "local";
}

export function payloadTooLarge(request: Request, max = 1_000_000): boolean {
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const size = Number(raw);
  return Number.isFinite(size) && size > max;
}

export function limitedResponse(): Response {
  return Response.json(
    { ok: false, error: "Too many requests. Wait a minute and try again." },
    { status: 429, headers: { "retry-after": "60", "cache-control": "private, no-store" } },
  );
}

export function tooLargeResponse(): Response {
  return Response.json(
    { ok: false, error: "Request is too large." },
    { status: 413, headers: { "cache-control": "private, no-store" } },
  );
}
