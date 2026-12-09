import assert from "node:assert/strict";
import test from "node:test";
import { shieldDecision } from "./request-shield.mjs";

test("normal reads and the first sign-in are allowed", () => {
  assert.equal(shieldDecision({ pathname: "/login", method: "GET", ip: "203.0.113.1" }), null);
  assert.equal(shieldDecision({ pathname: "/api/auth/sign-in", method: "POST", ip: "203.0.113.4" }), null);
});

test("path traversal is refused outside the dev module server", () => {
  assert.equal(shieldDecision({ pathname: "/org/../api/health", method: "GET" }).status, 400);
  assert.equal(shieldDecision({ pathname: "/src/routes/index.tsx", method: "GET" }), null);
});

test("trace and oversized bodies are refused", () => {
  assert.equal(shieldDecision({ pathname: "/", method: "TRACE" }).status, 405);
  assert.equal(shieldDecision({ pathname: "/api/hooks/abc", method: "POST", contentLength: "2000000" }).status, 413);
  assert.equal(shieldDecision({ pathname: "/api/auth/sign-in/email", method: "POST", contentLength: "100001", ip: "203.0.113.20" }).status, 413);
  assert.equal(shieldDecision({ pathname: "/api/auth/sign-in/email", method: "POST", contentLength: "100000", ip: "203.0.113.21" }), null);
});

test("a fake size and a flood of server calls are refused", () => {
  assert.equal(shieldDecision({ pathname: "/api/hooks/abc", method: "POST", contentLength: "huge" }).status, 400);
  for (let i = 0; i < 240; i += 1) {
    assert.equal(shieldDecision({ pathname: "/_server/run", method: "POST", ip: "203.0.113.50" }), null);
  }
  assert.equal(shieldDecision({ pathname: "/_server/run", method: "POST", ip: "203.0.113.50" }).status, 429);
});
test("sign-in attempts from one address stop after thirty in a minute", () => {
  for (let i = 0; i < 30; i += 1) {
    assert.equal(shieldDecision({ pathname: "/api/auth/sign-in/email", method: "POST", ip: "198.51.100.9" }), null);
  }
  assert.equal(shieldDecision({ pathname: "/api/auth/sign-in/email", method: "POST", ip: "198.51.100.9" }).status, 429);
  assert.equal(shieldDecision({ pathname: "/api/auth/sign-in/email", method: "POST", ip: "198.51.100.10" }), null);
});
