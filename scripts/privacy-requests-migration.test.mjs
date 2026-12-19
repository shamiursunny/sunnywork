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


test("request history query is isolated to the authenticated requester", async () => {
  const db = await createDatabase();
  try {
    await insertUser(db, "owner-1", "owner1@example.test");
    await insertUser(db, "owner-2", "owner2@example.test");
    await db.query(
      "insert into privacy_requests (id, user_id, request_type) values ($1, $2, 'access'), ($3, $4, 'erasure')",
      ["pr_owner_1", "owner-1", "pr_owner_2", "owner-2"],
    );

    const ownerOneRows = await db.query(
      "select id from privacy_requests where user_id = $1 order by created_at desc limit 20",
      ["owner-1"],
    );
    assert.deepEqual(ownerOneRows.rows.map((row) => row.id), ["pr_owner_1"]);
  } finally {
    await db.close();
  }
});

test("review lifecycle rejects updates after a request reaches a final status", async () => {
  const db = await createDatabase();
  try {
    await insertUser(db, "requester-3", "requester3@example.test");
    await insertUser(db, "reviewer-2", "reviewer2@example.test");
    const requestId = "pr_00000000-0000-4000-8000-000000000002";
    await db.query(
      "insert into privacy_requests (id, user_id, request_type) values ($1, $2, 'access')",
      [requestId, "requester-3"],
    );

    const movedToReview = await db.query(
      "update privacy_requests set status = 'in_review', reviewed_by = $2, reviewed_at = now(), updated_at = now() where id = $1 and status in ('pending', 'in_review') returning id",
      [requestId, "reviewer-2"],
    );
    assert.equal(movedToReview.rows.length, 1);

    const fulfilled = await db.query(
      "update privacy_requests set status = 'fulfilled', reviewed_by = $2, reviewed_at = now(), updated_at = now() where id = $1 and status in ('pending', 'in_review') returning id",
      [requestId, "reviewer-2"],
    );
    assert.equal(fulfilled.rows.length, 1);

    const attemptedReopen = await db.query(
      "update privacy_requests set status = 'in_review', reviewed_by = $2, reviewed_at = now(), updated_at = now() where id = $1 and status in ('pending', 'in_review') returning id",
      [requestId, "reviewer-2"],
    );
    assert.equal(attemptedReopen.rows.length, 0);

    const finalRow = await db.query("select status from privacy_requests where id = $1", [requestId]);
    assert.equal(finalRow.rows[0].status, "fulfilled");
  } finally {
    await db.close();
  }
});
