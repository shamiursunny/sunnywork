import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { PLAN_LIMITS, planId, toAccountPayload, type AccountPayload, type PlanId } from "@/lib/make/account";

export const loadAccount = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const userId = (context as { userId: string }).userId;
    const rows = await sql<{ plan: string; payload: string }>`
      select plan, payload from workspace_snapshots where user_id = ${userId}
    `;
    const row = rows[0];
    const billing = await sql<{ status: string }>`select status from client_accounts where user_id = ${userId}`;
    const billingStatus = billing[0]?.status === "suspended" ? "suspended" : "active";
    if (!row) return { ok: true as const, plan: "core" as PlanId, operations: PLAN_LIMITS.core.operations, payload: "", savedAt: "", billingStatus };
    const plan = planId(row.plan);
    let savedAt = "";
    try {
      savedAt = String((JSON.parse(row.payload) as { savedAt?: string }).savedAt || "");
    } catch {
      savedAt = "";
    }
    return { ok: true as const, plan, operations: PLAN_LIMITS[plan].operations, payload: typeof row.payload === "string" ? row.payload : "", savedAt, billingStatus };
  });

export const saveAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { payload: string }) => input)
  .handler(async ({ context, data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const userId = (context as { userId: string }).userId;
    let parsed: AccountPayload;
    try {
      parsed = JSON.parse(data.payload) as AccountPayload;
    } catch {
      return { ok: false as const, error: "Invalid workspace" };
    }
    if (!parsed || !Array.isArray(parsed.scenarios) || !parsed.workspace) {
      return { ok: false as const, error: "Invalid workspace" };
    }
    const existing = await sql<{ plan: string }>`select plan from workspace_snapshots where user_id = ${userId}`;
    const plan = planId(existing[0]?.plan);
    const limits = PLAN_LIMITS[plan];
    const payload = toAccountPayload(parsed);
    if (payload.scenarios.length > limits.scenarios) {
      return { ok: false as const, error: `${limits.label} stores ${limits.scenarios} scenarios. Remove some, then it will save.` };
    }
    payload.creditsUsed = Math.min(payload.creditsUsed, limits.operations);
    const raw = JSON.stringify(payload);
    if (raw.length > 1_500_000) return { ok: false as const, error: "Workspace is too large to store." };
    await sql`
      insert into workspace_snapshots (user_id, plan, payload, updated_at)
      values (${userId}, ${plan}, ${raw}, now())
      on conflict (user_id) do update set payload = excluded.payload, updated_at = now()
    `;
    return { ok: true as const, plan, operations: limits.operations, savedAt: payload.savedAt };
  });

export const deleteAccountData = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const userId = (context as { userId: string }).userId;
    await sql`delete from workspace_snapshots where user_id = ${userId}`;
    const { recordAudit } = await import("./audit.server");
    await recordAudit(sql, userId, "account.data_erased");
    return { ok: true as const };
  });
