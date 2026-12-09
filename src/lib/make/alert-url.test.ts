import assert from "node:assert/strict";
import test from "node:test";
import { publicAlertUrl } from "./alert-url.ts";

test("accepts a public https url", () => {
  assert.equal(publicAlertUrl("https://example.com/hooks/fail").hostname, "example.com");
});

test("rejects http and localhost", () => {
  assert.throws(() => publicAlertUrl("http://example.com/hook"), /HTTPS/);
  assert.throws(() => publicAlertUrl("https://localhost/hook"), /not allowed/);
});
