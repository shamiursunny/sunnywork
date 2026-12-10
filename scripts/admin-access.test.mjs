import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ADMIN_EMAIL,
  isAdminEmail,
  isSuperAdminEmail,
  normalizeEmail,
  normalizeGrantEmail,
} from "../src/lib/make/admin.ts";

describe("admin email rules", () => {
  it("treats only the configured super admin email as super admin", () => {
    assert.equal(isSuperAdminEmail(ADMIN_EMAIL), true);
    assert.equal(isSuperAdminEmail("  Shamiur.Sunny@Gmail.com "), true);
    assert.equal(isSuperAdminEmail("someone.else@gmail.com"), false);
    assert.equal(isSuperAdminEmail(null), false);
    assert.equal(isSuperAdminEmail(undefined), false);
  });

  it("keeps isAdminEmail as the super-admin check", () => {
    assert.equal(isAdminEmail(ADMIN_EMAIL), true);
    assert.equal(isAdminEmail("other@example.com"), false);
  });

  it("normalizes emails for grant storage", () => {
    assert.equal(normalizeEmail("  Person@Example.COM "), "person@example.com");
    assert.equal(normalizeGrantEmail(" Person@Example.COM "), "person@example.com");
  });

  it("rejects invalid grant emails", () => {
    assert.equal(normalizeGrantEmail("not-an-email"), null);
    assert.equal(normalizeGrantEmail("missing-dot@localhost"), null);
    assert.equal(normalizeGrantEmail(""), null);
    assert.equal(normalizeGrantEmail(null), null);
  });
});
