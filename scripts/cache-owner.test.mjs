import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cacheBelongsTo } from "../src/lib/make/cache-owner.ts";

describe("cacheBelongsTo", () => {
  it("accepts a cache tagged with the signed-in user's id", () => {
    assert.equal(cacheBelongsTo("user_a", "user_a", false), true);
    assert.equal(cacheBelongsTo("dev-user", "dev-user", true), true);
  });

  it("rejects another account's cache and untagged legacy cache for real users", () => {
    assert.equal(cacheBelongsTo("user_a", "user_b", false), false);
    assert.equal(cacheBelongsTo("user_b", "user_a", false), false);
    assert.equal(cacheBelongsTo("", "user_a", false), false);
  });

  it("keeps the single-user dev fallback working with any cache tag", () => {
    assert.equal(cacheBelongsTo("", "dev-user", true), true);
    assert.equal(cacheBelongsTo("user_a", "dev-user", true), true);
  });

  it("rejects when there is no signed-in user", () => {
    assert.equal(cacheBelongsTo("user_a", "", false), false);
    assert.equal(cacheBelongsTo("", "", true), false);
  });
});
