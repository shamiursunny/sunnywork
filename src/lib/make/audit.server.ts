import { randomUUID } from "node:crypto";

export type AuditEntry = {
  id: string;
  actorUserId: string | null;
  actorEmail: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
};

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

export async function recordAudit(
  sql: Sql,
  actorUserId: string | null,
  action: string,
  target = "",
  detail = "",
): Promise<void> {
  try {
    let actorEmail = "";
    if (actorUserId) {
      const rows = await sql<{ email: string }>`select email from "user" where id = ${actorUserId}`;
      actorEmail = rows[0]?.email || "";
    }
    await sql`
      insert into audit_log (id, actor_user_id, actor_email, action, target, detail)
      values (${`aud_${randomUUID()}`}, ${actorUserId}, ${actorEmail}, ${action}, ${String(target).slice(0, 200)}, ${String(detail).slice(0, 500)})
    `;
  } catch {
    // Audit must never break the operation being recorded.
  }
}

export async function listAudit(sql: Sql, actorUserId: string | null, limit = 50): Promise<AuditEntry[]> {
  const cap = Math.max(1, Math.min(100, Math.floor(limit) || 50));
  const rows = actorUserId
    ? await sql<{
        id: string;
        actor_user_id: string | null;
        actor_email: string;
        action: string;
        target: string;
        detail: string;
        created_at: string;
      }>`
        select id, actor_user_id, actor_email, action, target, detail, created_at
        from audit_log where actor_user_id = ${actorUserId}
        order by created_at desc limit ${cap}
      `
    : await sql<{
        id: string;
        actor_user_id: string | null;
        actor_email: string;
        action: string;
        target: string;
        detail: string;
        created_at: string;
      }>`
        select id, actor_user_id, actor_email, action, target, detail, created_at
        from audit_log
        order by created_at desc limit ${cap}
      `;
  return rows.map((row) => ({
    id: row.id,
    actorUserId: row.actor_user_id,
    actorEmail: row.actor_email || "",
    action: row.action,
    target: row.target || "",
    detail: row.detail || "",
    createdAt: String(row.created_at || ""),
  }));
}
