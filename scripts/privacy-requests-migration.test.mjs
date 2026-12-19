import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";

const authSchema = readFileSync(new URL("../migrations/0001_auth.sql", import.meta.url), "utf8");
const privacyMigration = readFileSync(new URL("../migrations/0009_privacy_requests.sql", import.meta.url), "utf8");

async function createDatabase() {
  const db = new PGlite();
  await db.exec(authSchema);
  await db.exec(privacyMigration);
  return db;
}

async function insertUser(db, id, email) {
  await db.query(
    'insert into "user" ("id", "name", "email", "emailVerified") values ($1, $2, $3, true)',
    [id, id, email],
  );
}

test("privacy request migration applies to the current Better Auth user schema", async () => {
  const db = await createDatabase();
  try {
    const result = await db.query(
      "select table_name from information_schema.tables where table_schema = 'public' and table_name = 'privacy_requests'",
    );
    assert.equal(result.rows.length, 1);
    const indexes = await db.query(
      "select indexname from pg_indexes where schemaname = 'public' and tablename = 'privacy_requests'",
    );
    assert.ok(indexes.rows.some((row) => row.indexname === "privacy_requests_user_created_idx"));
  } finally {
    await db.close();
  }
});

test("privacy request type and status constraints reject unsupported values", async () => {
  const db = await createDatabase();
  try {
    await insertUser(db, "requester-1", "requester@example.test");
    await assert.rejects(() =>
      db.query(
        "insert into privacy_requests (id, user_id, request_type) values ('pr-invalid-type', 'requester-1', 'profiling')",
      ),
    );
    await assert.rejects(() =>
      db.query(
        "insert into privacy_requests (id, user_id, request_type, status) values ('pr-invalid-status', 'requester-1', 'access', 'completed')",
      ),
    );
  } finally {
    await db.close();
  }
});

test("reviewer deletion nulls reviewer identity and requester deletion cascades request", async () => {
  const db = await createDatabase();
  try {
    await insertUser(db, "requester-2", "requester2@example.test");
    await insertUser(db, "reviewer-1", "reviewer@example.test");
    await db.query(
      "insert into privacy_requests (id, user_id, request_type, status, reviewed_by, reviewed_at) values ($1, $2, 'access', 'in_review', $3, now())",
      ["pr_00000000-0000-4000-8000-000000000001", "requester-2", "reviewer-1"],
    );

    await db.query('delete from "user" where "id" = $1', ["reviewer-1"]);
    const afterReviewerDeletion = await db.query(
      "select reviewed_by from privacy_requests where id = $1",
      ["pr_00000000-0000-4000-8000-000000000001"],
    );
    assert.equal(afterReviewerDeletion.rows[0].reviewed_by, null);

    await db.query('delete from "user" where "id" = $1', ["requester-2"]);
    const afterRequesterDeletion = await db.query(
      "select count(*)::int as count from privacy_requests where id = $1",
      ["pr_00000000-0000-4000-8000-000000000001"],
    );
    assert.equal(afterRequesterDeletion.rows[0].count, 0);
  } finally {
    await db.close();
  }
});

test("privacy request migration is idempotent", async () => {
  const db = await createDatabase();
  try {
    await db.exec(privacyMigration);
    const result = await db.query(
      "select count(*)::int as count from information_schema.tables where table_schema = 'public' and table_name = 'privacy_requests'",
    );
    assert.equal(result.rows[0].count, 1);
  } finally {
    await db.close();
  }
});
