import { createHash, randomBytes } from "node:crypto";

export type ApiKeyInfo = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

async function sql(): Promise<Sql> {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

export function hashApiKey(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createApiKey(userId: string, nameRaw: string): Promise<{ info: ApiKeyInfo; token: string }> {
  const dbo = await sql();
  const name = String(nameRaw || "").trim().slice(0, 60) || "Workspace key";
  const token = `sk_sunny_${randomBytes(32).toString("base64url")}`;
  const id = `key_${randomBytes(9).toString("hex")}`;
  const prefix = `${token.slice(0, 16)}…`;
  await dbo`
    insert into api_keys (id, user_id, name, key_hash, key_prefix)
    values (${id}, ${userId}, ${name}, ${hashApiKey(token)}, ${prefix})
  `;
  const created = await dbo<{ created_at: string }>`select created_at from api_keys where id = ${id}`;
  return {
    token,
    info: { id, name, prefix, createdAt: String(created[0]?.created_at || new Date().toISOString()), lastUsedAt: null },
  };
}

export async function listApiKeys(userId: string): Promise<ApiKeyInfo[]> {
  const dbo = await sql();
  const rows = await dbo<{ id: string; name: string; key_prefix: string; created_at: string; last_used_at: string | null }>`
    select id, name, key_prefix, created_at, last_used_at
    from api_keys
    where user_id = ${userId} and revoked_at is null
    order by created_at desc
    limit 50
  `;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    prefix: row.key_prefix,
    createdAt: String(row.created_at || ""),
    lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
  }));
}

export async function revokeApiKey(userId: string, keyId: string): Promise<boolean> {
  const dbo = await sql();
  const rows = await dbo<{ id: string }>`
    update api_keys set revoked_at = now()
    where id = ${keyId} and user_id = ${userId} and revoked_at is null
    returning id
  `;
  return Boolean(rows[0]);
}

export type AuthenticatedApiUser = {
  userId: string;
  email: string | null;
  via: "api-key" | "session";
  keyId?: string;
};

export async function authenticateApiKey(token: string): Promise<AuthenticatedApiUser | null> {
  const trimmed = token.trim();
  if (!trimmed.startsWith("sk_sunny_") || trimmed.length < 24) return null;
  const dbo = await sql();
  const rows = await dbo<{ id: string; user_id: string; name: string }>`
    select id, user_id, name from api_keys
    where key_hash = ${hashApiKey(trimmed)} and revoked_at is null
  `;
  const row = rows[0];
  if (!row) return null;
  await dbo`update api_keys set last_used_at = now() where id = ${row.id}`.catch(() => []);
  const users = await dbo<{ email: string }>`select email from "user" where id = ${row.user_id}`;
  return { userId: row.user_id, email: users[0]?.email || null, via: "api-key", keyId: row.id };
}

export async function authenticateRequest(request: Request): Promise<AuthenticatedApiUser | null> {
  const header = request.headers.get("authorization") || "";
  const bearer = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (bearer.startsWith("sk_sunny_")) return authenticateApiKey(bearer);
  const { auth, authConfigured } = await import("@/lib/auth/server");
  if (!authConfigured) return null;
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return null;
  return { userId: session.user.id, email: session.user.email ?? null, via: "session" };
}
