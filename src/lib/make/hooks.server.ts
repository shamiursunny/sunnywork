import { PLAN_LIMITS, planId, type AccountPayload } from "./account";
import { runScenario } from "./engine";
import { clientAddress, limitedResponse, payloadTooLarge, tooLargeResponse, tooMany } from "./guard";
import type { Webhook } from "./types";

const hits = new Map<string, number[]>();

function limited(token: string): boolean {
  const now = Date.now();
  const recent = (hits.get(token) ?? []).filter((at) => now - at < 60_000);
  if (recent.length >= 30) {
    hits.set(token, recent);
    return true;
  }
  recent.push(now);
  hits.set(token, recent);
  return false;
}

export async function acceptHook(token: string, request: Request): Promise<Response> {
  if (!/^[\w-]{6,80}$/.test(token)) return Response.json({ ok: false, error: "Unknown webhook" }, { status: 404 });
  if (payloadTooLarge(request)) return tooLargeResponse();
  if (limited(token) || tooMany(`hook:${clientAddress(request)}`, 60)) return limitedResponse();
  const text = await request.text();
  let body: unknown = {};
  if (text) {
    try {
      body = JSON.parse(text.slice(0, 100_000));
    } catch {
      body = { raw: text.slice(0, 8000) };
    }
  }
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ user_id: string; plan: string; payload: string }>`
    select user_id, plan, payload from workspace_snapshots
  `;
  for (const row of rows) {
    let payload: AccountPayload;
    try {
      payload = JSON.parse(row.payload) as AccountPayload;
    } catch {
      continue;
    }
    const hook = payload.webhooks?.find((item) => item.token === token);
    if (!hook) continue;
    return runHook(sql, row.user_id, row.plan, payload, hook, body);
  }
  return Response.json({ ok: false, error: "Unknown webhook" }, { status: 404 });
}

async function runHook(
  sql: Awaited<ReturnType<typeof import("@/lib/db").getSql>>,
  userId: string,
  planRaw: string,
  payload: AccountPayload,
  hook: Webhook,
  body: unknown,
): Promise<Response> {
  const plan = PLAN_LIMITS[planId(planRaw)];
  const billing = await sql<{ status: string }>`select status from client_accounts where user_id = ${userId}`;
  if (billing[0]?.status === "suspended") {
    return Response.json({ ok: false, error: "This account is suspended." }, { status: 402 });
  }
  if ((payload.creditsUsed || 0) >= plan.operations) {
    return Response.json({ ok: false, error: "Operations limit reached for this account." }, { status: 402 });
  }
  const scenario = payload.scenarios.find((item) => item.id === hook.scenarioId);
  if (!scenario) return Response.json({ ok: false, error: "This webhook is not attached to a scenario." }, { status: 409 });
  const result = await runScenario({
    scenario,
    triggerPayload: body,
    workspace: payload.workspace,
    stores: payload.stores,
    webhooks: payload.webhooks,
    connections: payload.connections,
    agents: payload.agents,
    customTools: payload.customTools,
    scenarios: payload.scenarios,
  });
  const now = new Date().toISOString();
  const next: AccountPayload = {
    ...payload,
    savedAt: now,
    workspace: result.workspace,
    stores: result.stores,
    webhooks: result.webhooks.map((item) =>
      item.id === hook.id ? { ...item, lastPayload: body, lastAt: now } : item,
    ),
    executions: [result.execution, ...(payload.executions ?? [])].slice(0, 20),
    creditsUsed: Math.min(plan.operations, (payload.creditsUsed || 0) + result.execution.operations),
    scenarios: payload.scenarios.map((item) =>
      item.id === scenario.id ? { ...item, lastRunAt: result.execution.finishedAt, operations: item.operations + result.execution.operations } : item,
    ),
    audit: [
      { id: `aud_${now}`, at: now, action: "webhook.received", detail: hook.name },
      ...(payload.audit ?? []),
    ].slice(0, 80),
  };
  await sql`
    update workspace_snapshots set payload = ${JSON.stringify(next)}, updated_at = now() where user_id = ${userId}
  `;
  const { recordAudit } = await import("./audit.server");
  await recordAudit(sql, userId, "webhook.received", hook.id, hook.name);
  return Response.json({
    ok: result.execution.status === "success",
    status: result.execution.status,
    operations: result.execution.operations,
  });
}
