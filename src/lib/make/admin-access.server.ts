import { normalizeEmail, normalizeGrantEmail, isSuperAdminEmail } from "@/lib/make/admin";

export type AdminGrant = {
  email: string;
  userId: string | null;
  grantedBy: string;
  createdAt: string;
};

async function sql() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

export async function userEmailById(userId: string): Promise<string | null> {
  const query = await sql();
  const rows = await query<{ email: string }>`select email from "user" where id = ${userId}`;
  return rows[0]?.email ? normalizeEmail(rows[0].email) : null;
}

export async function emailIsAdmin(email: string | null | undefined): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (isSuperAdminEmail(normalized)) return true;
  const query = await sql();
  const rows = await query<{ email: string }>`
    select email from admin_grants
    where email = ${normalized} and revoked_at is null
  `;
  return Boolean(rows[0]);
}

export async function callerIsAdmin(userId: string): Promise<boolean> {
  return emailIsAdmin(await userEmailById(userId));
}

export async function callerIsSuperAdmin(userId: string): Promise<boolean> {
  return isSuperAdminEmail(await userEmailById(userId));
}

export async function listAdminGrants(): Promise<AdminGrant[]> {
  const query = await sql();
  const rows = await query<{
    email: string;
    user_id: string | null;
    granted_by: string;
    created_at: string;
  }>`
    select email, user_id, granted_by, created_at
    from admin_grants
    where revoked_at is null
    order by created_at asc
  `;
  return rows.map((row) => ({
    email: row.email,
    userId: row.user_id || null,
    grantedBy: row.granted_by,
    createdAt: String(row.created_at || ""),
  }));
}

export async function grantAdminAccess(
  grantedByEmail: string,
  targetEmailRaw: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const target = normalizeGrantEmail(targetEmailRaw);
  if (!target) return { ok: false, error: "Enter a valid email address to grant admin access." };
  if (isSuperAdminEmail(target)) {
    return { ok: false, error: "The super admin account already has admin access." };
  }
  const query = await sql();
  const users = await query<{ id: string }>`select id from "user" where lower(email) = ${target}`;
  await query`
    insert into admin_grants (email, user_id, granted_by, created_at, revoked_at)
    values (${target}, ${users[0]?.id || null}, ${normalizeEmail(grantedByEmail)}, now(), null)
    on conflict (email) do update set
      user_id = excluded.user_id,
      granted_by = excluded.granted_by,
      created_at = now(),
      revoked_at = null
  `;
  return { ok: true };
}

export async function revokeAdminAccess(
  targetEmailRaw: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const target = normalizeGrantEmail(targetEmailRaw);
  if (!target) return { ok: false, error: "Enter a valid email address." };
  if (isSuperAdminEmail(target)) {
    return { ok: false, error: "The super admin account cannot be revoked." };
  }
  const query = await sql();
  await query`update admin_grants set revoked_at = now() where email = ${target} and revoked_at is null`;
  return { ok: true };
}
