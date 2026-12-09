import assert from "node:assert/strict";
import test from "node:test";
import { isBlockedAddress, isBlockedHost } from "../src/lib/make/net-guard.ts";

test("private, loopback, and numeric hosts are blocked", () => {
  assert.equal(isBlockedHost("127.0.0.1"), true);
  assert.equal(isBlockedHost("2130706433"), true);
  assert.equal(isBlockedHost("10.1.2.3"), true);
  assert.equal(isBlockedHost("169.254.169.254"), true);
  assert.equal(isBlockedAddress("::1"), true);
  assert.equal(isBlockedAddress("::ffff:127.0.0.1"), true);
  assert.equal(isBlockedHost("example.com"), false);
});
