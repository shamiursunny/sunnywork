import { planId, type PlanId, type AccountPayload } from "./account";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

export type UserSnapshot = {
  plan: PlanId;
  payload: AccountPayload;
};

export async function loadUserSnapshot(sql: Sql, userId: string): Promise<UserSnapshot | null> {
  const rows = await sql<{ plan: string; payload: string }>`
    select plan, payload from workspace_snapshots where user_id = ${userId}
  `;
  const row = rows[0];
  if (!row) return null;
  try {
    return { plan: planId(row.plan), payload: JSON.parse(row.payload) as AccountPayload };
  } catch {
    return null;
  }
}

export async function saveUserSnapshot(sql: Sql, userId: string, plan: PlanId, payload: AccountPayload): Promise<void> {
  await sql`
    update workspace_snapshots set plan = ${plan}, payload = ${JSON.stringify(payload)}, updated_at = now()
    where user_id = ${userId}
  `;
}
