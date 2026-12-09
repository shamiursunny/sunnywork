import { getModule } from "./catalog";
import type { Scenario } from "./types";

export type PreflightIssue = {
  level: "error" | "warn";
  moduleId?: string;
  message: string;
};

export function preflight(scenario: Scenario): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  if (!scenario.modules.length) {
    return [{ level: "error", message: "Add at least one module before running." }];
  }

  const ids = new Set(scenario.modules.map((module) => module.id));
  for (const edge of scenario.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) {
      issues.push({ level: "error", message: "A route points at a module that is not on the canvas." });
    }
    if (edge.from === edge.to) {
      issues.push({ level: "error", moduleId: edge.from, message: "A module cannot route to itself." });
    }
  }

  if (hasCycle(scenario)) {
    issues.push({ level: "error", message: "This scenario loops. A run has to move forward." });
  }

  for (const module of scenario.modules) {
    const def = getModule(module.appId, module.moduleId);
    if (!def) {
      issues.push({
        level: "error",
        moduleId: module.id,
        message: `Unknown module ${module.appId}:${module.moduleId}.`,
      });
      continue;
    }
    for (const field of def.fields) {
      if (!field.required) continue;
      const value = module.params[field.key];
      if (value == null || (typeof value === "string" && value.trim() === "")) {
        issues.push({
          level: "error",
          moduleId: module.id,
          message: `${def.name} is missing ${field.label}.`,
        });
      }
    }
    if (
      module.appId === "tools" &&
      module.moduleId === "call" &&
      String(module.params.name ?? "").trim().toLowerCase() === scenario.name.trim().toLowerCase()
    ) {
      issues.push({ level: "error", moduleId: module.id, message: "Run a scenario cannot call this same scenario." });
    }
    if (module.moduleId === "router") {
      const routes = scenario.edges.filter((edge) => edge.from === module.id && edge.kind !== "error");
      if (routes.length < 2) {
        issues.push({ level: "warn", moduleId: module.id, message: "This router has fewer than two routes." });
      }
    }
  }

  const incoming = new Set(scenario.edges.map((edge) => edge.to));
  const outgoing = new Set(scenario.edges.map((edge) => edge.from));
  const starts = scenario.modules.filter((module) => !incoming.has(module.id));
  if (starts.length > 1) {
    issues.push({ level: "warn", message: `${starts.length} modules start this scenario. Each one runs.` });
  }
  const loose = scenario.modules.filter(
    (module) => scenario.modules.length > 1 && !incoming.has(module.id) && !outgoing.has(module.id),
  );
  if (loose.length) {
    issues.push({
      level: "warn",
      message: `${loose.length} module${loose.length === 1 ? " is" : "s are"} not connected.`,
    });
  }
  if (scenario.modules.length > 100) {
    issues.push({ level: "warn", message: "More than 100 modules. This browser will run them slowly." });
  }
  return issues;
}

function hasCycle(scenario: Scenario): boolean {
  const next = new Map<string, string[]>();
  for (const module of scenario.modules) next.set(module.id, []);
  for (const edge of scenario.edges) next.get(edge.from)?.push(edge.to);
  const seen = new Map<string, 0 | 1 | 2>();
  const visit = (id: string): boolean => {
    const mark = seen.get(id) ?? 0;
    if (mark === 1) return true;
    if (mark === 2) return false;
    seen.set(id, 1);
    for (const child of next.get(id) ?? []) {
      if (next.has(child) && visit(child)) return true;
    }
    seen.set(id, 2);
    return false;
  };
  return scenario.modules.some((module) => visit(module.id));
}
