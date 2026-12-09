/** @type {Map<string, number[]>} */
const buckets = new Map();

/**
 * @param {string} key
 * @param {number} limit
 * @param {number} windowMs
 */
function allow(key, limit, windowMs) {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((at) => now - at < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) {
    const oldest = buckets.keys().next().value;
    if (oldest) buckets.delete(oldest);
  }
  return true;
}

/**
 * Blocks oversized bodies and repeated sign-in, billing, and webhook posts.
 * Returns null when the request may continue.
 * @param {{ pathname?: string, method?: string, contentLength?: string, ip?: string }} input
 * @returns {{ status: number, error: string } | null}
 */
export function shieldDecision({ pathname, method = "GET", contentLength = "", ip = "unknown" }) {
  const path = String(pathname || "/").split("?")[0] || "/";
  const verb = String(method || "GET").toUpperCase();
  if (verb === "TRACE" || verb === "TRACK") {
    return { status: 405, error: "Method not allowed." };
  }
  if (!path.startsWith("/@") && !path.startsWith("/src/") && !path.startsWith("/node_modules/") && (path.includes("..") || path.includes("\\") || path.includes("\0"))) {
    return { status: 400, error: "Bad request." };
  }
  const length = Number(contentLength || 0);
  if (contentLength && !Number.isFinite(length)) {
    return { status: 400, error: "Bad request." };
  }
  if (verb === "POST" && path.startsWith("/api/auth") && Number.isFinite(length) && length > 100_000) {
    return { status: 413, error: "Request is too large." };
  }
  if (Number.isFinite(length) && length > 1_000_000) {
    return { status: 413, error: "Request is too large." };
  }
  const address = String(ip || "unknown").slice(0, 80);
  if (verb === "POST" && path.startsWith("/api/auth") && !allow(`auth:${address}`, 30, 60_000)) {
    return { status: 429, error: "Too many sign-in attempts. Try again in a minute." };
  }
  if (verb === "POST" && path.startsWith("/api/paddle/webhook") && !allow(`paddle:${address}`, 60, 60_000)) {
    return { status: 429, error: "Too many billing events. Try again in a minute." };
  }
  if (verb === "POST" && path.startsWith("/api/hooks/") && !allow(`hook:${address}`, 60, 60_000)) {
    return { status: 429, error: "Too many webhook calls from this address. Try again in a minute." };
  }
  if (verb === "POST" && (path.startsWith("/_server") || path.startsWith("/_serverFn")) && !allow(`rpc:${address}`, 240, 60_000)) {
    return { status: 429, error: "Too many requests. Try again in a minute." };
  }
  return null;
}

export const SECURITY_TXT = `Contact: mailto:shamiur.sunny@gmail.com
Expires: 2027-11-22T00:00:00.000Z
Policy: /security
Preferred-Languages: en
`;

