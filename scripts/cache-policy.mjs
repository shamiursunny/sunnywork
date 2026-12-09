const MARKETING = new Set(["/", "/pricing", "/product", "/apps", "/templates", "/login", "/privacy", "/terms", "/security", "/status"]);

const PRIVATE = "private, no-store";
const REVALIDATE = "private, no-cache";
const STATIC = "public, max-age=31536000, immutable";
const MEDIA = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800, stale-if-error=86400";
const PAGE = "public, max-age=60, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400";
const EDGE_MEDIA = "public, s-maxage=604800, stale-while-revalidate=604800, stale-if-error=86400";
const EDGE_PAGE = "public, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400";

/**
 * @param {string} path
 */
function isMedia(path) {
  return /\.(?:png|jpe?g|webp|gif|svg|ico)$/.test(path);
}

/**
 * Cache-Control for GET/HEAD. Browsers use max-age. Shared caches use s-maxage.
 * Account, API, and host-specific manifest responses are never stored.
 * @param {string} pathname
 * @param {{ cookie?: string, dev?: boolean, method?: string, search?: string }} [options]
 * @returns {string | null}
 */
export function cacheControl(pathname, { cookie = "", dev = false, method = "GET", search = "" } = {}) {
  const verb = String(method || "GET").toUpperCase();
  if (verb !== "GET" && verb !== "HEAD") return PRIVATE;
  const path = String(pathname || "/").split("?")[0] || "/";
  if (String(search || "").includes("install=")) return REVALIDATE;
  if (
    path.startsWith("/api/") ||
    path.startsWith("/auth/") ||
    path.startsWith("/_server") ||
    path.startsWith("/org") ||
    path === "/__grok/manifest.webmanifest" ||
    path === "/__grok/manifest.json"
  ) {
    return PRIVATE;
  }
  if (dev && (path.startsWith("/@") || path.startsWith("/src/") || path.startsWith("/node_modules/"))) {
    return null;
  }
  if (path === "/robots.txt" || path === "/sitemap.xml" || path === "/.well-known/security.txt") return PAGE;
  if (!dev && path.startsWith("/assets/")) return STATIC;
  if (isMedia(path)) return dev ? "public, max-age=300" : MEDIA;
  if (MARKETING.has(path)) return dev || cookie ? REVALIDATE : PAGE;
  return REVALIDATE;
}

/** Cache-Control plus the headers a CDN reads when it ignores s-maxage placement.
 * @param {string} pathname
 * @param {{ cookie?: string, dev?: boolean, method?: string, search?: string }} [options]
 * @returns {{ "cache-control": string, "cdn-cache-control"?: string, "vercel-cdn-cache-control"?: string, vary?: string } | null}
 */
export function cacheHeaders(pathname, options = {}) {
  const browser = cacheControl(pathname, options);
  if (!browser) return null;
  /** @type {{ "cache-control": string, "cdn-cache-control"?: string, "vercel-cdn-cache-control"?: string, vary?: string }} */
  const headers = { "cache-control": browser };
  if (options.dev) return headers;
  const path = String(pathname || "/").split("?")[0] || "/";
  const edge = /no-store|private|no-cache/i.test(browser)
    ? "no-store"
    : browser.includes("immutable")
      ? browser
      : isMedia(path)
        ? EDGE_MEDIA
        : EDGE_PAGE;
  headers["cdn-cache-control"] = edge;
  headers["vercel-cdn-cache-control"] = edge;
  if (edge.startsWith("public") && !browser.includes("immutable")) headers.vary = "Cookie";
  return headers;
}

export const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), accelerometer=(), gyroscope=(), magnetometer=(), usb=(), bluetooth=(), hid=(), display-capture=()",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "x-dns-prefetch-control": "off",
  "x-permitted-cross-domain-policies": "none",
  "cross-origin-resource-policy": "same-site",
  "origin-agent-cluster": "?1",
};

export const PRODUCTION_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://cdn.paddle.com https://*.paddle.com https://grok.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "frame-src 'self' https://*.paddle.com",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join("; ");

export const HSTS = "max-age=31536000; includeSubDomains";

/** Dev policy: blocks unexpected content, but still allows the preview and Vite. */
export const DEV_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.paddle.com https://*.paddle.com https://grok.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' http: https: ws: wss:",
  "frame-src 'self' https://*.paddle.com",
  "worker-src 'self' blob:",
].join("; ");



