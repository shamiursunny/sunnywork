import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canReviewPrivacyRequestStatus,
  validatePrivacyRequestInput,
  validatePrivacyReviewInput,
} from "../src/lib/make/privacy-policy.ts";

test("privacy request input accepts supported types and trims optional details", () => {
  assert.deepEqual(
    validatePrivacyRequestInput({ requestType: "access", message: "  Please provide my data.  " }),
    { requestType: "access", message: "Please provide my data." },
  );
  assert.deepEqual(validatePrivacyRequestInput({ requestType: "other" }), {
    requestType: "other",
    message: "",
  });
});

test("privacy request input rejects unsupported types and oversized details", () => {
  assert.throws(() => validatePrivacyRequestInput(null), /valid privacy request type/i);
  assert.throws(
    () => validatePrivacyRequestInput({ requestType: "profiling" }),
    /valid privacy request type/i,
  );
  assert.throws(
    () => validatePrivacyRequestInput({ requestType: "access", message: "x".repeat(2001) }),
    /2,000 characters/i,
  );
});

test("admin review input validates request identifiers and review statuses", () => {
  const requestId = "pr_00000000-0000-4000-8000-000000000001";
  assert.deepEqual(validatePrivacyReviewInput({ requestId, status: "in_review" }), {
    requestId,
    status: "in_review",
  });
  assert.throws(
    () => validatePrivacyReviewInput({ requestId: "not-an-id", status: "fulfilled" }),
    /valid privacy request/i,
  );
  assert.throws(
    () => validatePrivacyReviewInput({ requestId, status: "cancelled" }),
    /valid review status/i,
  );
});

test("privacy request status cannot be reopened after a terminal decision", () => {
  assert.equal(canReviewPrivacyRequestStatus("pending", "in_review"), true);
  assert.equal(canReviewPrivacyRequestStatus("pending", "fulfilled"), true);
  assert.equal(canReviewPrivacyRequestStatus("in_review", "declined"), true);
  assert.equal(canReviewPrivacyRequestStatus("fulfilled", "in_review"), false);
  assert.equal(canReviewPrivacyRequestStatus("declined", "fulfilled"), false);
  assert.equal(canReviewPrivacyRequestStatus("cancelled", "in_review"), false);
});
