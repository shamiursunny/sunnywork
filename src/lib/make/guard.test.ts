import assert from "node:assert/strict";
import test from "node:test";
import { payloadTooLarge, tooMany } from "./guard.ts";

test("a key is blocked after the limit and a different key is not", () => {
  const key = `test-${Date.now()}`;
  assert.equal(tooMany(key, 2, 60_000), false);
  assert.equal(tooMany(key, 2, 60_000), false);
  assert.equal(tooMany(key, 2, 60_000), true);
  assert.equal(tooMany(`${key}-other`, 2, 60_000), false);
});

test("an oversized content length is refused and a normal one is not", () => {
  assert.equal(payloadTooLarge(new Request("https://example.com", { headers: { "content-length": "1000001" } })), true);
  assert.equal(payloadTooLarge(new Request("https://example.com", { headers: { "content-length": "1200" } })), false);
  assert.equal(payloadTooLarge(new Request("https://example.com")), false);
});
