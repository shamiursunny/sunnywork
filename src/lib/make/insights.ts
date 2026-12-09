import { PLAN_LIMITS, type PlanId } from "./account";
import { getModule } from "./catalog";
import { preflight } from "./preflight";
import type { Connection, DataStore, Execution, Scenario, Webhook } from "./types";

export type RunTotals = {
  runs: number;
  success: number;
  error: number;
  other: number;
  operations: number;
  successRate: number;
  medianMs: number;
  p95Ms: number;
};

export type ScenarioMetric = RunTotals & { id: string; name: string; on: boolean };

export type ModuleHotspot = { name: string; appId: string; failures: number; runs: number };

export type DayBucket = { day: string; runs: number; errors: number; operations: number };

export type StoreProfile = {
  id: string;
  name: string;
  records: number;
  uniqueKey?: string;
  duplicateKeys: number;
  columns: { key: string; filled: number; empty: number }[];
};

export type RolloutFinding = {
  id: string;
  level: "block" | "warn";
  title: string;
  detail: string;
};

function durationMs(run: Execution): number {
  const fromSteps = run.steps.reduce((sum, step) => sum + (Number(step.durationMs) || 0), 0);
  if (!run.finishedAt) return fromSteps;
  const ms = new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime();
  return Number.isFinite(ms) && ms >= 0 ? ms : fromSteps;
}

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[index] ?? 0;
}

export function summarizeRuns(runs: Execution[]): RunTotals {
  const finished = runs.filter((run) => run.status !== "running");
  const success = finished.filter((run) => run.status === "success").length;
  const error = finished.filter((run) => run.status === "error").length;
  const durations = finished.map(durationMs);
  return {
    runs: finished.length,
    success,
    error,
    other: Math.max(0, finished.length - success - error),
    operations: finished.reduce((sum, run) => sum + (Number(run.operations) || 0), 0),
    successRate: finished.length ? Math.round((success / finished.length) * 100) : 0,
    medianMs: percentile(durations, 0.5),
    p95Ms: percentile(durations, 0.95),
  };
}

export function metricsByScenario(scenarios: Scenario[], runs: Execution[]): ScenarioMetric[] {
  return scenarios.map((scenario) => {
    const mine = runs.filter((run) => run.scenarioId === scenario.id);
    return { id: scenario.id, name: scenario.name, on: scenario.status === "on", ...summarizeRuns(mine) };
  });
}

export function moduleHotspots(runs: Execution[]): ModuleHotspot[] {
  const map = new Map<string, ModuleHotspot>();
  for (const run of runs) {
    for (const step of run.steps) {
      const key = `${step.appId}:${step.moduleName}`;
      const row = map.get(key) ?? { name: step.moduleName, appId: step.appId, failures: 0, runs: 0 };
      row.runs += 1;
      if (step.status === "error") row.failures += 1;
      map.set(key, row);
    }
  }
  return [...map.values()].sort((a, b) => b.failures - a.failures || b.runs - a.runs).slice(0, 12);
}

export function runsByDay(runs: Execution[], days = 14): DayBucket[] {
  const buckets: DayBucket[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);
    buckets.push({ day: date.toISOString().slice(0, 10), runs: 0, errors: 0, operations: 0 });
  }
  const index = new Map(buckets.map((bucket, i) => [bucket.day, i]));
  for (const run of runs) {
    const day = run.startedAt.slice(0, 10);
    const at = index.get(day);
    if (at == null) continue;
    const bucket = buckets[at];
    if (!bucket) continue;
    bucket.runs += 1;
    bucket.operations += Number(run.operations) || 0;
    if (run.status === "error") bucket.errors += 1;
  }
  return buckets;
}

function isEmpty(value: unknown): boolean {
  return value == null || value === "";
}

export function profileStores(stores: DataStore[]): StoreProfile[] {
  return stores.map((store) => {
    const seen = new Set<string>(store.keys);
    for (const record of store.records) {
      for (const key of Object.keys(record)) seen.add(key);
    }
    const columns = [...seen].map((key) => {
      let filled = 0;
      let empty = 0;
      for (const record of store.records) {
        if (isEmpty(record[key])) empty += 1;
        else filled += 1;
      }
      return { key, filled, empty };
    });
    let duplicateKeys = 0;
    if (store.uniqueKey) {
      const counts = new Map<string, number>();
      for (const record of store.records) {
        const value = String(record[store.uniqueKey] ?? "");
        if (!value) continue;
        counts.set(value, (counts.get(value) ?? 0) + 1);
      }
      duplicateKeys = [...counts.values()].filter((count) => count > 1).length;
    }
    return {
      id: store.id,
      name: store.name,
      records: store.records.length,
      uniqueKey: store.uniqueKey,
      duplicateKeys,
      columns,
    };
  });
}

export function rolloutFindings(input: {
  scenarios: Scenario[];
  connections: Connection[];
  webhooks: Webhook[];
  stores: DataStore[];
  failureWebhook: string;
  plan: PlanId;
}): RolloutFinding[] {
  const findings: RolloutFinding[] = [];
  const limits = PLAN_LIMITS[input.plan] ?? PLAN_LIMITS.core;
  if (input.scenarios.length > limits.scenarios) {
    findings.push({
      id: "scenario-cap",
      level: "block",
      title: "Scenario cap",
      detail: `${input.scenarios.length} scenarios are saved. This plan allows ${limits.scenarios}.`,
    });
  }
  if (!input.scenarios.length) {
    findings.push({ id: "no-scenarios", level: "block", title: "No scenarios", detail: "There is nothing to hand to a customer yet." });
  }

  const connectionById = new Map(input.connections.map((connection) => [connection.id, connection]));
  for (const scenario of input.scenarios) {
    if (scenario.status !== "on") continue;
    const issues = preflight(scenario);
    for (const issue of issues.filter((item) => item.level === "error")) {
      findings.push({
        id: `${scenario.id}-${issue.message}`,
        level: "block",
        title: scenario.name,
        detail: issue.message,
      });
    }
    const trigger = scenario.modules.some((module) => getModule(module.appId, module.moduleId)?.kind === "trigger");
    if (!trigger) {
      findings.push({
        id: `${scenario.id}-trigger`,
        level: "warn",
        title: scenario.name,
        detail: "This live scenario has no gateway or schedule module. It can only be started by hand.",
      });
    }
    if (scenario.pausedReason) {
      findings.push({
        id: `${scenario.id}-paused`,
        level: "block",
        title: scenario.name,
        detail: scenario.pausedReason,
      });
    }
    const seen = new Set<string>();
    for (const module of scenario.modules) {
      if (!module.connectionId || seen.has(module.connectionId)) continue;
      seen.add(module.connectionId);
      const connection = connectionById.get(module.connectionId);
      if (!connection) {
        findings.push({
          id: `${scenario.id}-${module.connectionId}-missing`,
          level: "block",
          title: scenario.name,
          detail: "A module points at a connection that was deleted.",
        });
      } else if (connection.status === "error") {
        findings.push({
          id: `${scenario.id}-${connection.id}-failed`,
          level: "block",
          title: connection.name,
          detail: `Used by ${scenario.name}, and the last check failed.`,
        });
      } else if (!connection.live) {
        findings.push({
          id: `${scenario.id}-${connection.id}-demo`,
          level: "warn",
          title: connection.name,
          detail: `Used by ${scenario.name}. It has not passed a live check.`,
        });
      }
    }
  }

  for (const connection of input.connections) {
    if (connection.status === "error") {
      findings.push({
        id: `connection-${connection.id}`,
        level: "block",
        title: connection.name,
        detail: "This connection is marked as failed.",
      });
    }
  }

  const scenarioIds = new Set(input.scenarios.map((scenario) => scenario.id));
  for (const hook of input.webhooks) {
    if (!hook.scenarioId || !scenarioIds.has(hook.scenarioId)) {
      findings.push({
        id: `hook-${hook.id}`,
        level: "warn",
        title: hook.name,
        detail: "This webhook is not attached to a scenario in this workspace.",
      });
    }
  }

  const failure = input.failureWebhook.trim();
  if (failure && !failure.startsWith("https://")) {
    findings.push({
      id: "failure-webhook",
      level: "block",
      title: "Failure webhook",
      detail: "The failure address must start with https://.",
    });
  } else if (!failure) {
    findings.push({
      id: "failure-webhook-empty",
      level: "warn",
      title: "Failure webhook",
      detail: "Failed runs stay in History only. Set an HTTPS address before go-live if someone must be told.",
    });
  }

  for (const store of profileStores(input.stores)) {
    if (store.duplicateKeys > 0) {
      findings.push({
        id: `store-${store.id}`,
        level: "block",
        title: store.name,
        detail: `${store.duplicateKeys} duplicate values on the unique key.`,
      });
    }
  }

  return findings;
}

export function metricsCsv(rows: ScenarioMetric[]): string {
  const header = ["scenario", "active", "runs", "success", "error", "other", "success_rate", "operations", "median_ms", "p95_ms"];
  const lines = rows.map((row) =>
    [row.name, row.on ? "yes" : "no", row.runs, row.success, row.error, row.other, row.successRate, row.operations, row.medianMs, row.p95Ms]
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}
