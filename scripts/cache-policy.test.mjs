import assert from "node:assert/strict";
import test from "node:test";
import { cacheControl, cacheHeaders, SECURITY_HEADERS } from "./cache-policy.mjs";

test("account and API responses are never stored", () => {
  assert.equal(cacheControl("/org"), "private, no-store");
  assert.equal(cacheControl("/api/paddle/webhook", { method: "POST" }), "private, no-store");
  assert.equal(cacheControl("/api/health"), "private, no-store");
});

test("hashed production assets are immutable and pictures tell the CDN to keep them longer", () => {
  assert.equal(cacheControl("/assets/app-abc123.js"), "public, max-age=31536000, immutable");
  assert.match(cacheControl("/og.jpg"), /max-age=86400/);
  assert.match(cacheControl("/og.jpg"), /s-maxage=604800/);
  assert.equal(cacheControl("/@vite/client", { dev: true }), null);
  assert.equal(cacheControl("/__grok/manifest.webmanifest"), "private, no-store");
});

test("public pages carry a short browser lifetime and a longer shared lifetime", () => {
  const home = cacheHeaders("/");
  assert.match(home["cache-control"], /max-age=60/);
  assert.match(home["cache-control"], /s-maxage=600/);
  assert.match(home["cache-control"], /stale-if-error=86400/);
  assert.equal(home["cdn-cache-control"], "public, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400");
  assert.equal(home["vercel-cdn-cache-control"], home["cdn-cache-control"]);
  assert.equal(home.vary, "Cookie");
  assert.match(cacheHeaders("/og.jpg")["cdn-cache-control"], /s-maxage=604800/);
  assert.equal(cacheHeaders("/org")["cdn-cache-control"], "no-store");
  assert.equal(cacheHeaders("/api/health")["vercel-cdn-cache-control"], "no-store");
  assert.equal(cacheHeaders("/", { dev: true })["cdn-cache-control"], undefined);
  assert.equal(cacheControl("/pricing", { cookie: "session=1" }), "private, no-cache");
  assert.equal(cacheControl("/", { search: "?install=1" }), "private, no-cache");
  assert.equal(cacheControl("/", { dev: true }), "private, no-cache");
  assert.equal(cacheControl("/og.jpg", { dev: true }), "public, max-age=300");
  assert.equal(SECURITY_HEADERS["x-content-type-options"], "nosniff");
  assert.match(SECURITY_HEADERS["permissions-policy"], /camera=\(\)/);
  assert.equal(SECURITY_HEADERS["cross-origin-resource-policy"], "same-site");
  assert.match(cacheControl("/.well-known/security.txt"), /s-maxage=600/);
  assert.match(cacheControl("/privacy"), /public/);
  assert.match(cacheControl("/robots.txt"), /s-maxage=600/);
});
