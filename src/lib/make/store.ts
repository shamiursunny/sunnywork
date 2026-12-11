import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { runScenario, type RunHooks } from "./engine";
import { uid } from "./ids";
import { snapshotEdges, snapshotModules, snapshotNotes } from "./layout";
import {
  seedAgents,
  seedConnections,
  seedExecutions,
  seedFolders,
  seedScenarios,
  seedStores,
  seedWebhooks,
  seedWorkspace,
  emptyWorkspace,
} from "./seed";
import { PLAN_LIMITS, type PlanId } from "./account";
import { isScheduleDue } from "./schedule";
import { notifyFailure } from "./server-fns";
import { scenarioFromExport } from "./scenario-transfer";
import { TEMPLATES } from "./templates";
import type {
  Agent,
  AuditEvent,
  Bundle,
  Connection,
  DataStore,
  Execution,
  Folder,
  Scenario,
  Webhook,
  WorkspaceData,
} from "./types";

type MakeState = {
  orgName: string;
  timezone: string;
  folders: Folder[];
  scenarios: Scenario[];
  connections: Connection[];
  webhooks: Webhook[];
  stores: DataStore[];
  agents: Agent[];
  customTools: import("./types").CustomTool[];
  executions: Execution[];
  audit: AuditEvent[];
  workspace: WorkspaceData;
  creditsUsed: number;
  creditsLimit: number;
  creditsPeriod: string;
  plan: PlanId;
  billingStatus: "active" | "suspended";
  touchedAt: string;
  cloudSavedAt: string;
  cacheOwnerId: string;
  failureWebhook: string;
  setFailureWebhook: (url: string) => void;
  hydrated: boolean;
  setHydrated: (v: boolean) => void;
  tagCacheOwner: (userId: string) => void;
  resetForUser: (userId: string) => void;
  setOrgName: (name: string) => void;
  setTimezone: (tz: string) => void;
  createScenario: (partial?: Partial<Scenario>) => Scenario | null;
  updateScenario: (id: string, patch: Partial<Scenario>) => void;
  deleteScenario: (id: string) => void;
  duplicateScenario: (id: string) => Scenario | undefined;
  importScenario: (raw: string) => Scenario;
  fromTemplate: (templateId: string) => Scenario | undefined;
  addFolder: (name: string) => Folder;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  addConnection: (appId: string, name: string, account: string, secret?: string) => Connection;
  removeConnection: (id: string) => void;
  setConnection: (id: string, patch: Partial<Connection>) => void;
  toggleConnection: (id: string) => void;
  addWebhook: (name: string, scenarioId?: string) => Webhook;
  rotateWebhook: (id: string) => void;
  removeWebhook: (id: string) => void;
  fireWebhook: (id: string, payload: unknown) => Promise<Execution | undefined>;
  addStore: (name: string, uniqueKey?: string) => DataStore;
  updateStore: (id: string, patch: Partial<DataStore>) => void;
  removeStore: (id: string) => void;
  addAgent: (name: string, system: string, extra?: Partial<Agent>) => Agent;
  updateAgent: (id: string, patch: Partial<Agent>) => void;
  upsertAgent: (agent: Agent) => void;
  removeAgent: (id: string) => void;
  addCustomTool: (tool: { name: string; description: string; modules: import("./types").ModuleNode[]; edges: import("./types").RouteEdge[] }) => import("./types").CustomTool;
  runCustomTool: (name: string) => Promise<Execution | undefined>;
  run: (
    scenarioId: string,
    payload?: unknown,
    hooks?: RunHooks,
    startFrom?: { moduleId: string; incoming: Bundle[] },
    dry?: boolean,
  ) => Promise<Execution | undefined>;
  resume: (executionId: string, hooks?: RunHooks) => Promise<Execution | undefined>;
  pushVersion: (id: string, label: string) => void;
  restoreVersion: (id: string, versionId: string) => void;
  tickSchedules: () => Promise<void>;
  reset: () => void;
  clearWorkspace: () => void;
};

function blankScenario(partial?: Partial<Scenario>): Scenario {
  const now = new Date().toISOString();
  return {
    id: uid("scn"),
    name: "New scenario",
    description: "",
    folderId: "fld_all",
    status: "off",
    scheduling: { type: "on-demand" },
    modules: [],
    edges: [],
    notes: [],
    versions: [],
    createdAt: now,
    updatedAt: now,
    operations: 0,
    ...partial,
  };
}

const initial = {
  orgName: "Acme",
  timezone: "UTC",
  folders: seedFolders,
  scenarios: seedScenarios,
  connections: seedConnections,
  webhooks: seedWebhooks,
  stores: seedStores,
  agents: seedAgents,
  customTools: [],
  executions: seedExecutions,
  audit: [] as AuditEvent[],
  workspace: seedWorkspace(),
  creditsUsed: 240,
  creditsLimit: 1000,
  creditsPeriod: new Date().toISOString().slice(0, 7),
  plan: "core" as PlanId,
  billingStatus: "active" as const,
  touchedAt: "",
  cloudSavedAt: "",
  cacheOwnerId: "",
  failureWebhook: "",
};

let persistTimer: ReturnType<typeof setTimeout> | undefined;
let persistPending: { name: string; value: string } | null = null;

function flushPersist() {
  if (!persistPending || typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(persistPending.name, persistPending.value);
  } catch {
    /* quota */
  }
  persistPending = null;
}

const debounceStorage = {
  getItem: (name: string) => {
    if (typeof localStorage === "undefined") return null;
    try {
      return localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string) => {
    persistPending = { name, value };
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(flushPersist, 400);
  },
  removeItem: (name: string) => {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(name);
  },
};

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flushPersist);
}

function operationsLimitMessage(plan: PlanId, used: number) {
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.core;
  return `Operations limit reached (${used}/${limits.operations}). The ${limits.label} plan includes ${limits.operations.toLocaleString()} operations this month.`;
}

function withAudit(state: { audit?: AuditEvent[] }, action: string, detail: string): AuditEvent[] {
  return [{ id: uid("aud"), at: new Date().toISOString(), action, detail: detail.slice(0, 180) }, ...(state.audit ?? [])].slice(0, 80);
}

export const useMakeStore = create<MakeState>()(
  persist(
    (set, get) => ({
      ...initial,
      hydrated: false,
      setHydrated: (v) => set({ hydrated: v }),
      tagCacheOwner: (userId) => {
        if (get().cacheOwnerId !== userId) set({ cacheOwnerId: userId });
      },
      resetForUser: (userId) => {
        if (persistTimer) {
          clearTimeout(persistTimer);
          persistTimer = undefined;
        }
        persistPending = null;
        if (typeof localStorage !== "undefined") {
          try {
            localStorage.removeItem("make-handoff-v1");
          } catch {
            /* ignore */
          }
        }
        set({ ...initial, workspace: seedWorkspace(), hydrated: true, cacheOwnerId: userId });
      },
      setOrgName: (name) => set({ orgName: name }),
      setTimezone: (tz) => set({ timezone: tz }),
      setFailureWebhook: (url) => set({ failureWebhook: url.trim() }),
      createScenario: (partial) => {
        const plan = PLAN_LIMITS[get().plan] ?? PLAN_LIMITS.core;
        if (get().scenarios.length >= plan.scenarios) return null;
        const scn = blankScenario(partial);
        set((s) => ({ scenarios: [scn, ...s.scenarios], audit: withAudit(s, "scenario.created", scn.name) }));
        return scn;
      },
      updateScenario: (id, patch) =>
        set((s) => ({
          scenarios: s.scenarios.map((sc) =>
            sc.id === id ? { ...sc, ...patch, updatedAt: new Date().toISOString() } : sc,
          ),
        })),
      deleteScenario: (id) =>
        set((s) => {
          const name = s.scenarios.find((sc) => sc.id === id)?.name ?? id;
          return {
            scenarios: s.scenarios.filter((sc) => sc.id !== id),
            webhooks: s.webhooks.map((w) => (w.scenarioId === id ? { ...w, scenarioId: undefined } : w)),
            audit: withAudit(s, "scenario.deleted", name),
          };
        }),
      duplicateScenario: (id) => {
        const src = get().scenarios.find((s) => s.id === id);
        if (!src) return;
        const plan = PLAN_LIMITS[get().plan] ?? PLAN_LIMITS.core;
        if (get().scenarios.length >= plan.scenarios) return;
        const copy = blankScenario({
          ...src,
          id: uid("scn"),
          name: `${src.name} (copy)`,
          status: "off",
          operations: 0,
          lastRunAt: undefined,
          versions: [],
        });
        set((s) => ({ scenarios: [copy, ...s.scenarios], audit: withAudit(s, "scenario.duplicated", copy.name) }));
        return copy;
      },
      importScenario: (raw) => {
        const plan = PLAN_LIMITS[get().plan] ?? PLAN_LIMITS.core;
        if (get().scenarios.length >= plan.scenarios) throw new Error("This plan's scenario limit is reached.");
        const scn = blankScenario(scenarioFromExport(raw));
        set((s) => ({ scenarios: [scn, ...s.scenarios], audit: withAudit(s, "scenario.imported", scn.name) }));
        return scn;
      },
      fromTemplate: (templateId) => {
        const tpl = TEMPLATES.find((t) => t.id === templateId);
        if (!tpl) return;
        const scn = blankScenario({
          name: tpl.scenario.name,
          description: tpl.scenario.description,
          scheduling: tpl.scenario.scheduling,
          modules: tpl.scenario.modules.map((m) => ({ ...m, id: uid("m") })),
          edges: [],
        });
        const idMap: Record<string, string> = {};
        tpl.scenario.modules.forEach((m, i) => {
          idMap[m.id] = scn.modules[i].id;
        });
        scn.edges = tpl.scenario.edges.map((e) => ({
          ...e,
          id: uid("e"),
          from: idMap[e.from],
          to: idMap[e.to],
        }));
        set((s) => ({ scenarios: [scn, ...s.scenarios] }));
        return scn;
      },
       addFolder: (name) => {
         const folder = { id: uid("fld"), name };
         set((s) => ({ folders: [...s.folders, folder] }));
         return folder;
       },
       renameFolder: (id, name) => {
         const trimmed = name.trim();
         if (!trimmed || id === "fld_all") return;
         set((s) => ({
           folders: s.folders.map((f) => (f.id === id ? { ...f, name: trimmed } : f)),
         }));
       },
       deleteFolder: (id) => {
         if (id === "fld_all") return;
         set((s) => ({
           folders: s.folders.filter((f) => f.id !== id),
           scenarios: s.scenarios.map((scn) =>
             scn.folderId === id ? { ...scn, folderId: "fld_all" } : scn,
           ),
         }));
       },
      addConnection: (appId, name, account, secret) => {
        const c: Connection = {
          id: uid("c"),
          appId,
          name,
          account,
          secret: secret?.trim() || undefined,
          live: false,
          status: "error",
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ connections: [c, ...s.connections] }));
        return c;
      },
      setConnection: (id, patch) =>
        set((s) => ({
          connections: s.connections.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      removeConnection: (id) => set((s) => ({ connections: s.connections.filter((c) => c.id !== id) })),
      toggleConnection: (id) =>
        set((s) => ({
          connections: s.connections.map((c) =>
            c.id === id ? { ...c, status: c.status === "valid" ? "error" : "valid" } : c,
          ),
        })),
      addWebhook: (name, scenarioId) => {
        const w: Webhook = {
          id: uid("wh"),
          name,
          token: `whk_${uid("").slice(-6)}`,
          scenarioId,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ webhooks: [w, ...s.webhooks] }));
        return w;
      },
      removeWebhook: (id) => set((s) => ({ webhooks: s.webhooks.filter((w) => w.id !== id) })),
      rotateWebhook: (id) =>
        set((s) => ({
          webhooks: s.webhooks.map((w) =>
            w.id === id ? { ...w, token: `whk_${uid("").slice(-8)}` } : w,
          ),
        })),
      fireWebhook: async (id, payload) => {
        const w = get().webhooks.find((x) => x.id === id);
        if (!w?.scenarioId) return;
        set((s) => ({
          webhooks: s.webhooks.map((x) =>
            x.id === id ? { ...x, lastPayload: payload, lastAt: new Date().toISOString() } : x,
          ),
        }));
        const scn = get().scenarios.find((x) => x.id === w.scenarioId);
        const trigger = scn?.modules.find((m) => m.appId === "webhooks");
        if (trigger && scn) {
          get().updateScenario(scn.id, {
            modules: scn.modules.map((m) => (m.id === trigger.id ? { ...m, dataStructure: payload } : m)),
          });
        }
        return get().run(w.scenarioId, payload);
      },
      addStore: (name, uniqueKey) => {
        const ds: DataStore = { id: uid("ds"), name, keys: uniqueKey ? [uniqueKey] : [], uniqueKey, records: [] };
        set((s) => ({ stores: [ds, ...s.stores] }));
        return ds;
      },
      updateStore: (id, patch) =>
        set((s) => ({
          stores: s.stores.map((ds) => (ds.id === id ? { ...ds, ...patch } : ds)),
        })),
      removeStore: (id) => set((s) => ({ stores: s.stores.filter((ds) => ds.id !== id) })),
      addAgent: (name, system, extra) => {
        const a: Agent = {
          id: uid("ag"),
          name,
          system,
          model: extra?.model || "grok-4.5",
          tools: extra?.tools ?? [],
          createdAt: new Date().toISOString(),
          provider: extra?.provider || "grok",
          apiKey: extra?.apiKey,
          baseUrl: extra?.baseUrl,
        };
        set((s) => ({ agents: [a, ...s.agents] }));
        return a;
      },
      updateAgent: (id, patch) =>
        set((s) => ({
          agents: s.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
        })),
      upsertAgent: (agent) =>
        set((s) => {
          const i = s.agents.findIndex((a) => a.id === agent.id);
          if (i < 0) return { agents: [agent, ...s.agents] };
          const next = s.agents.slice();
          next[i] = { ...s.agents[i], ...agent };
          return { agents: next };
        }),
      removeAgent: (id) => set((s) => ({ agents: s.agents.filter((a) => a.id !== id) })),
      addCustomTool: (tool) => {
        const name = tool.name.trim().slice(0, 80);
        const saved: import("./types").CustomTool = {
          id: uid("tool"),
          name,
          description: tool.description.trim().slice(0, 240),
          modules: tool.modules,
          edges: tool.edges,
          createdAt: new Date().toISOString(),
        };
        set((s) => ({
          customTools: [saved, ...(s.customTools ?? []).filter((item) => item.name.toLowerCase() !== name.toLowerCase())].slice(0, 30),
        }));
        return saved;
      },
      runCustomTool: async (name) => {
        const tool = (get().customTools ?? []).find((item) => item.name.toLowerCase() === name.toLowerCase());
        if (!tool) return;
        if (get().billingStatus === "suspended") {
          const now = new Date().toISOString();
          const execution: Execution = {
            id: uid("ex"),
            scenarioId: tool.id,
            scenarioName: tool.name,
            status: "error",
            startedAt: now,
            finishedAt: now,
            operations: 0,
            steps: [
              {
                moduleId: tool.modules[0]?.id ?? "billing",
                appId: "tools",
                moduleName: "Billing",
                status: "error",
                input: null,
                output: null,
                error: "This account is suspended. Runs stay paused until an admin restores billing.",
                durationMs: 0,
                operations: 0,
              },
            ],
          };
          set((s) => ({ executions: [execution, ...s.executions].slice(0, 20) }));
          return execution;
        }
        if (get().creditsUsed >= (PLAN_LIMITS[get().plan] ?? PLAN_LIMITS.core).operations) {
          const now = new Date().toISOString();
          const execution: Execution = {
            id: uid("ex"),
            scenarioId: tool.id,
            scenarioName: tool.name,
            status: "error",
            startedAt: now,
            finishedAt: now,
            operations: 0,
            steps: [
              {
                moduleId: tool.modules[0]?.id ?? "limit",
                appId: "tools",
                moduleName: "Operations limit",
                status: "error",
                input: null,
                output: null,
                error: operationsLimitMessage(get().plan, get().creditsUsed),
                durationMs: 0,
                operations: 0,
              },
            ],
          };
          set((s) => ({ executions: [execution, ...s.executions].slice(0, 80) }));
          return execution;
        }
        const scenario: Scenario = {
          id: tool.id,
          name: tool.name,
          description: tool.description,
          folderId: "fld_all",
          status: "on",
          scheduling: { type: "on-demand" },
          modules: tool.modules,
          edges: tool.edges,
          notes: [],
          versions: [],
          createdAt: tool.createdAt,
          updatedAt: tool.createdAt,
          operations: 0,
        };
        const result = await runScenario({
          scenario,
          workspace: get().workspace,
          stores: get().stores,
          webhooks: get().webhooks,
          connections: get().connections,
          agents: get().agents,
          customTools: get().customTools ?? [],
          scenarios: get().scenarios,
        });
        set((s) => ({
          workspace: result.workspace,
          stores: result.stores,
          webhooks: result.webhooks,
          executions: [result.execution, ...s.executions].slice(0, 80),
          creditsUsed: s.creditsUsed + result.execution.operations,
        }));
        return result.execution;
      },
      run: async (scenarioId, payload, hooks, startFrom, dry) => {
        const period = new Date().toISOString().slice(0, 7);
        if (get().creditsPeriod !== period) set({ creditsUsed: 0, creditsPeriod: period });
        const scenario = get().scenarios.find((s) => s.id === scenarioId);
        if (!scenario) return;
        if (get().billingStatus === "suspended") {
          const now = new Date().toISOString();
          const execution: Execution = {
            id: uid("ex"),
            scenarioId,
            scenarioName: scenario.name,
            status: "error",
            startedAt: now,
            finishedAt: now,
            operations: 0,
            steps: [
              {
                moduleId: scenario.modules[0]?.id ?? "billing",
                appId: "tools",
                moduleName: "Billing",
                status: "error",
                input: null,
                output: null,
                error: "This account is suspended. Runs stay paused until an admin restores billing.",
                durationMs: 0,
                operations: 0,
              },
            ],
          };
          set((s) => ({ executions: [execution, ...s.executions].slice(0, 20) }));
          return execution;
        }
        if (get().creditsUsed >= (PLAN_LIMITS[get().plan] ?? PLAN_LIMITS.core).operations) {
          const now = new Date().toISOString();
          const execution: Execution = {
            id: uid("ex"),
            scenarioId,
            scenarioName: scenario.name,
            status: "error",
            startedAt: now,
            finishedAt: now,
            operations: 0,
            steps: [
              {
                moduleId: scenario.modules[0]?.id ?? "limit",
                appId: "tools",
                moduleName: "Operations limit",
                status: "error",
                input: null,
                output: null,
                error: operationsLimitMessage(get().plan, get().creditsUsed),
                durationMs: 0,
                operations: 0,
              },
            ],
          };
          set((s) => ({ executions: [execution, ...s.executions].slice(0, 80) }));
          return execution;
        }
        const result = await runScenario({
          scenario,
          triggerPayload: payload,
          workspace: get().workspace,
          stores: get().stores,
          webhooks: get().webhooks,
          connections: get().connections,
          agents: get().agents,
          customTools: get().customTools ?? [],
          scenarios: get().scenarios,
          hooks,
          startFrom,
          dry: dry === true,
        });
        const execution = dry ? { ...result.execution, dry: true } : result.execution;
        if (dry) {
          set((s) => ({
            executions: [execution, ...s.executions].slice(0, 80),
            audit: withAudit(s, "scenario.dry-run", scenario.name),
          }));
          return execution;
        }
        set((s) => ({
          workspace: result.workspace,
          stores: result.stores,
          webhooks: result.webhooks,
          executions: [execution, ...s.executions].slice(0, 80),
          audit: withAudit(s, `scenario.${execution.status}`, scenario.name),
          creditsUsed: s.creditsUsed + result.execution.operations,
          scenarios: s.scenarios.map((sc) => {
            if (sc.id !== scenarioId) return sc;
            const modules = sc.modules.map((m) => {
              const step = [...result.execution.steps].reverse().find((st) => st.moduleId === m.id && st.output != null);
              if (!step) return m;
              const out = Array.isArray(step.output) ? step.output[0] : step.output;
              return { ...m, dataStructure: out ?? m.dataStructure };
            });
            return {
              ...sc,
              modules,
              lastRunAt: result.execution.finishedAt,
              operations: sc.operations + result.execution.operations,
            };
          }),
        }));
        const hook = get().failureWebhook;
        if (result.execution.status === "error" && hook) {
          const failed = result.execution.steps.find((st) => st.status === "error");
          void notifyFailure({
            data: {
              url: hook,
              scenarioName: result.execution.scenarioName,
              error: failed?.error || "Scenario failed",
            },
          });
        }
        return result.execution;
      },
      resume: (executionId, hooks) => {
        const ex = get().executions.find((e) => e.id === executionId);
        if (!ex?.resume) return Promise.resolve(undefined);
        return get().run(ex.scenarioId, undefined, hooks, ex.resume);
      },
      pushVersion: (id, label) =>
        set((s) => ({
          scenarios: s.scenarios.map((sc) => {
            if (sc.id !== id) return sc;
            const version = {
              id: uid("ver"),
              at: new Date().toISOString(),
              label,
              modules: snapshotModules(sc.modules),
              edges: snapshotEdges(sc.edges),
              notes: snapshotNotes(sc.notes),
            };
            return { ...sc, versions: [version, ...(sc.versions ?? [])].slice(0, 20) };
          }),
        })),
      restoreVersion: (id, versionId) =>
        set((s) => ({
          scenarios: s.scenarios.map((sc) => {
            if (sc.id !== id) return sc;
            const v = (sc.versions ?? []).find((x) => x.id === versionId);
            if (!v) return sc;
            return {
              ...sc,
              modules: snapshotModules(v.modules),
              edges: snapshotEdges(v.edges),
              notes: snapshotNotes(v.notes),
              updatedAt: new Date().toISOString(),
            };
          }),
        })),
      tickSchedules: async () => {
        const list = get().scenarios;
        if (!list.some((sc) => sc.status === "on" && sc.scheduling.type !== "on-demand")) return;
        const now = new Date();
        const due: string[] = [];
        const scenarios = get().scenarios.map((sc) => {
          if (sc.status !== "on") return sc;
          const sch = sc.scheduling;
          if (sch.type === "on-demand") return sc;
          const last = sc.lastScheduledAt ? new Date(sc.lastScheduledAt).getTime() : 0;
          if (last === 0) {
            return { ...sc, lastScheduledAt: now.toISOString() };
          }
          if (!isScheduleDue(sch, sc.lastScheduledAt, now)) return sc;
          due.push(sc.id);
          return { ...sc, lastScheduledAt: now.toISOString() };
        });
        if (due.length) set({ scenarios });
        else if (scenarios.some((sc, i) => sc.lastScheduledAt !== get().scenarios[i]?.lastScheduledAt)) {
          set({ scenarios });
        }
        for (const sid of due) {
          await get().run(sid);
        }
      },
      reset: () => set((s) => ({ ...initial, workspace: seedWorkspace(), hydrated: true, cacheOwnerId: s.cacheOwnerId })),
      clearWorkspace: () =>
        set((s) => ({
          scenarios: [],
          connections: [],
          webhooks: [],
          stores: [],
          agents: [],
          customTools: [],
          executions: [],
          folders: [{ id: "fld_all", name: "All" }],
          workspace: emptyWorkspace(),
          creditsUsed: 0,
          failureWebhook: "",
          audit: withAudit(s, "workspace.erased", "Saved workspace erased"),
        })),
    }),
    {
      name: "make-workspace-v1",
      storage: createJSONStorage(() => debounceStorage),
      partialize: (s) => ({
        orgName: s.orgName,
        timezone: s.timezone,
        folders: s.folders,
        scenarios: s.scenarios.map((sc) => ({
          ...sc,
          versions: (sc.versions ?? []).slice(0, 8),
        })),
        connections: s.connections,
        webhooks: s.webhooks,
        stores: s.stores,
        agents: s.agents,
        customTools: s.customTools,
        executions: s.executions.slice(0, 20),
        audit: (s.audit ?? []).slice(0, 80),
        workspace: s.workspace,
        creditsUsed: s.creditsUsed,
        creditsPeriod: s.creditsPeriod,
        creditsLimit: s.creditsLimit,
        touchedAt: s.touchedAt,
        cacheOwnerId: s.cacheOwnerId,
        failureWebhook: s.failureWebhook,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const cap = PLAN_LIMITS.pro.operations;
        const period = new Date().toISOString().slice(0, 7);
        const patch: { creditsLimit?: number; creditsUsed?: number; creditsPeriod?: string } = {};
        if ((state.creditsPeriod || period) !== period) {
          patch.creditsUsed = 0;
          patch.creditsPeriod = period;
        } else if (state.creditsUsed > cap) {
          patch.creditsUsed = cap;
        }
        if (state.creditsLimit > cap) patch.creditsLimit = cap;
        if (Object.keys(patch).length) useMakeStore.setState(patch);
      },
    },
  ),
);
