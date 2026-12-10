import { PLAN_LIMITS, planId, type AccountPayload } from "./account";
import { runScenario } from "./engine";
import { isScheduleDue } from "./schedule";

type Sql = Awaited<ReturnType<typeof import("@/lib/db").getSql>>;

export type ScheduleRunSummary = {
  checked: number;
  initialized: number;
  ran: number;
  succeeded: number;
  failed: number;
  skipped: number;
  errors: number;
};

export async function runDueSchedules(sql: Sql, now: Date = new Date(), maxRuns = 25): Promise<ScheduleRunSummary> {
  const summary: ScheduleRunSummary = { checked: 0, initialized: 0, ran: 0, succeeded: 0, failed: 0, skipped: 0, errors: 0 };
  const { recordAudit } = await import("./audit.server");
  const rows = await sql<{ user_id: string; plan: string; payload: string }>`
    select user_id, plan, payload from workspace_snapshots
  `;
  let budget = Math.max(1, Math.floor(maxRuns) || 25);

  for (const row of rows) {
    let payload: AccountPayload;
    try {
      payload = JSON.parse(row.payload) as AccountPayload;
    } catch {
      continue;
    }
    const active = (payload.scenarios || []).filter((scenario) => scenario.status === "on" && scenario.scheduling?.type !== "on-demand");
    if (!active.length) continue;
    summary.checked += active.length;

    const billing = await sql<{ status: string }>`select status from client_accounts where user_id = ${row.user_id}`;
    const suspended = billing[0]?.status === "suspended";
    const plan = PLAN_LIMITS[planId(row.plan)];
    let dirty = false;

    const scenarios = [...(payload.scenarios || [])];
    for (let index = 0; index < scenarios.length; index += 1) {
      const scenario = scenarios[index];
      if (scenario.status !== "on" || scenario.scheduling?.type === "on-demand") continue;
      if (!scenario.lastScheduledAt) {
        scenarios[index] = { ...scenario, lastScheduledAt: now.toISOString() };
        summary.initialized += 1;
        dirty = true;
        continue;
      }
      if (!isScheduleDue(scenario.scheduling, scenario.lastScheduledAt, now)) continue;
      scenarios[index] = { ...scenario, lastScheduledAt: now.toISOString() };
      dirty = true;
      if (suspended || (payload.creditsUsed || 0) >= plan.operations || budget <= 0) {
        summary.skipped += 1;
        continue;
      }
      budget -= 1;
      summary.ran += 1;
      try {
        const result = await runScenario({
          scenario: scenarios[index],
          triggerPayload: { source: "schedule", at: now.toISOString() },
          workspace: payload.workspace,
          stores: payload.stores,
          webhooks: payload.webhooks,
          connections: payload.connections,
          agents: payload.agents,
          customTools: payload.customTools,
          scenarios,
        });
        payload = {
          ...payload,
          workspace: result.workspace,
          stores: result.stores,
          executions: [result.execution, ...(payload.executions ?? [])].slice(0, 20),
          creditsUsed: Math.min(plan.operations, (payload.creditsUsed || 0) + result.execution.operations),
          audit: [
            { id: `aud_${now.toISOString()}`, at: now.toISOString(), action: result.execution.status === "success" ? "schedule.ran" : "schedule.failed", detail: scenario.name },
            ...(payload.audit ?? []),
          ].slice(0, 80),
        };
        scenarios[index] = {
          ...scenarios[index],
          lastScheduledAt: now.toISOString(),
          lastRunAt: result.execution.finishedAt,
          operations: (scenarios[index].operations || 0) + result.execution.operations,
        };
        if (result.execution.status === "success") summary.succeeded += 1;
        else summary.failed += 1;
        await recordAudit(sql, row.user_id, result.execution.status === "success" ? "schedule.ran" : "schedule.failed", scenario.id, scenario.name);
      } catch (err) {
        summary.errors += 1;
        await recordAudit(sql, row.user_id, "schedule.error", scenario.id, err instanceof Error ? err.message : scenario.name);
      }
    }

    if (dirty) {
      const next: AccountPayload = { ...payload, scenarios, savedAt: now.toISOString() };
      await sql`
        update workspace_snapshots set payload = ${JSON.stringify(next)}, updated_at = now() where user_id = ${row.user_id}
      `;
    }
  }
  return summary;
}
