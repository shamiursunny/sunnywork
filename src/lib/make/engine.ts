import { appNeedsConnection, getModule } from "./catalog";
import { matchEdge } from "./filters";
import { grokComplete, customLlmComplete, proxyHttp, browserAct } from "./server-fns";
import {
  asArray,
  asNumber,
  asRecord,
  asString,
  getPath,
  interpolate,
  parseJsonLoose,
} from "./mapper";
import { evalExpr } from "./functions";
import { chunkText, evaluateOutput, searchChunks } from "./knowledge";
import type {
  Agent,
  Bundle,
  Connection,
  DataStore,
  Execution,
  ModuleNode,
  Scenario,
  StepLog,
  Webhook,
  WorkspaceData,
} from "./types";
import { uid } from "./ids";

export type RunHooks = {
  onStep?: (step: StepLog, live: { moduleId: string; status: StepLog["status"] }) => void;
};

export type RunInput = {
  scenario: Scenario;
  triggerPayload?: unknown;
  workspace: WorkspaceData;
  stores: DataStore[];
  webhooks: Webhook[];
  connections: Connection[];
  agents?: Agent[];
  customTools?: import("./types").CustomTool[];
  scenarios?: Scenario[];
  depth?: number;
  hooks?: RunHooks;
  startFrom?: { moduleId: string; incoming: Bundle[] };
  /** Skip network calls and writes. The graph still runs. */
  dry?: boolean;
};

export type RunResult = {
  execution: Execution;
  workspace: WorkspaceData;
  stores: DataStore[];
  webhooks: Webhook[];
};

type Ctx = {
  byNumber: Record<number, Bundle>;
  byId: Record<string, Bundle>;
  vars: Record<string, unknown>;
  numbers: Record<string, number>;
  workspace: WorkspaceData;
  stores: DataStore[];
  storeCheckpoint: DataStore[];
  webhooks: Webhook[];
  connections: Connection[];
  connection?: Connection;
  agents: Agent[];
  customTools: import("./types").CustomTool[];
  scenarios: Scenario[];
  scenarioId: string;
  depth: number;
  dry: boolean;
  outputs: Map<string, Bundle[]>;
  triggerBundle: Bundle;
};

function clone<T>(v: T): T {
  return structuredClone(v);
}

function push(ws: WorkspaceData, key: keyof WorkspaceData, item: unknown) {
  const list = ws[key] as unknown as unknown[];
  list.unshift(item);
  (ws as unknown as Record<string, unknown[]>)[key] = list.slice(0, 80);
}

function ensureStore(stores: DataStore[], name: string): DataStore {
  let s = stores.find((x) => x.name.toLowerCase() === name.toLowerCase());
  if (!s) {
    s = { id: uid("ds"), name, keys: [], records: [] };
    stores.push(s);
  }
  return s;
}

function resolveConnection(node: ModuleNode, connections: Connection[]): Connection | undefined {
  if (!appNeedsConnection(node.appId)) return undefined;
  const list = connections.filter((c) => c.appId === node.appId);
  const chosen =
    (node.connectionId ? list.find((c) => c.id === node.connectionId) : undefined) ??
    list.find((c) => c.status === "valid") ??
    list[0];
  if (!chosen) throw new Error(`No connection for this app. Add one in Connections.`);
  if (chosen.status === "error") throw new Error(`Connection "${chosen.name}" is invalid. Fix it in Connections.`);
  return chosen;
}

function stamp(bundles: Bundle[], conn?: Connection): Bundle[] {
  if (!conn) return bundles;
  return bundles.map((b) => ({
    ...b,
    __connection: { name: conn.name, account: conn.account, live: Boolean(conn.live) },
  }));
}

function findAgent(ctx: Ctx, name: string): Agent | undefined {
  const q = name.trim().toLowerCase();
  if (!q) return undefined;
  return ctx.agents.find((a) => a.id.toLowerCase() === q || a.name.toLowerCase() === q);
}

function notionHeaders(token: string): Record<string, string> {
  const value = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
  return { Authorization: value, "Notion-Version": "2022-06-28", "Content-Type": "application/json" };
}

function notionTitle(item: Record<string, unknown>): string {
  const properties = item.properties;
  if (!properties || typeof properties !== "object") return "";
  for (const value of Object.values(properties as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const title = (value as { title?: { plain_text?: string }[] }).title;
    if (Array.isArray(title) && title[0]?.plain_text) return title[0].plain_text;
  }
  return "";
}

async function vendorCall(url: string, method: string, headers: Record<string, string>, body?: unknown): Promise<unknown> {
  const res = await proxyHttp({
    data: {
      url,
      method,
      headers: JSON.stringify(headers),
      body: body === undefined ? "" : JSON.stringify(body),
    },
  });
  if (!res.ok) throw new Error(res.error);
  const parsed = parseJsonLoose(res.bodyText);
  if (res.status >= 400) {
    const record = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
    const message = typeof record.message === "string" ? record.message : res.bodyText.slice(0, 240);
    throw new Error(message || `Request failed (${res.status})`);
  }
  return parsed;
}

async function mondayCall(token: string, query: string): Promise<Record<string, unknown>> {
  const parsed = await vendorCall(
    "https://api.monday.com/v2",
    "POST",
    { Authorization: token, "Content-Type": "application/json" },
    { query },
  );
  const record = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  const errors = Array.isArray(record.errors) ? (record.errors as { message?: string }[]) : [];
  if (errors[0]?.message) throw new Error(errors[0].message);
  const data = record.data;
  if (!data || typeof data !== "object") throw new Error("Monday.com returned no data.");
  return data as Record<string, unknown>;
}

async function llmText(
  ctx: Ctx,
  q: Record<string, unknown>,
  fallback: "grok" | "openai" | "gemini" | "custom",
  promptOverride?: string,
): Promise<string> {
  const agent = findAgent(ctx, asString(q.agent));
  const provider = agent?.provider || fallback;
  const prompt = promptOverride ?? asString(q.prompt);
  const system = asString(q.system || agent?.system || "");
  const maxTokens = asNumber(q.maxTokens, 400);
  if (provider === "grok") {
    const res = await grokComplete({ data: { prompt, system, maxTokens } });
    if (!res.ok) throw new Error(res.error);
    return res.text;
  }
  const res = await customLlmComplete({
    data: {
      provider,
      url: asString(q.uri || agent?.baseUrl || ""),
      apiKey: asString(q.apiKey || agent?.apiKey || ""),
      model: asString(q.model || agent?.model || ""),
      prompt,
      system,
      maxTokens,
    },
  });
  if (!res.ok) throw new Error(res.error);
  return res.text;
}

async function executeModule(
  node: ModuleNode,
  incoming: Bundle[],
  ctx: Ctx,
): Promise<{ bundles: Bundle[]; operations: number; halt?: boolean }> {
  const def = getModule(node.appId, node.moduleId);
  if (!def) throw new Error(`Unknown module ${node.appId}:${node.moduleId}`);
     const paramsOf = (bundle: Bundle) => {
       const defaults: Record<string, unknown> = { ...(ctx.triggerBundle ?? {}) };
       const allBundles = Object.values(ctx.outputs).flat();
       for (const b of allBundles) {
         if (b && typeof b === "object") {
           const rec = b as Record<string, unknown>;
           for (const [k, v] of Object.entries(rec)) {
             if (v !== "" && v != null) defaults[k] = v;
           }

         }
       }
       Object.assign(defaults, ctx.vars);
       const merged: Record<string, unknown> = { ...defaults };
       for (const [k, v] of Object.entries(bundle ?? {})) {
         if (v !== "" && v != null) merged[k] = v;
       }
       return interpolate(node.params, {
         byNumber: { ...ctx.byNumber, 0: merged },
         byId: { ...ctx.byId, current: merged },
         vars: ctx.vars,
       }) as Record<string, unknown>;
     };

  const key = `${node.appId}:${node.moduleId}`;
  const now = new Date().toISOString();
  const first = incoming[0] ?? {};
  const p = paramsOf(first);

  if (ctx.dry && drySkips(key)) {
    return {
      bundles: [{ dryRun: true, module: key, params: p }],
      operations: 0,
    };
  }

  switch (key) {
    case "webhooks:custom":
    case "tools:basic":
    case "gmail:watch":
    case "stripe:watch":
    case "shopify:watch":
    case "typeform:watch":
      return { bundles: incoming.length ? incoming : [first], operations: 1 };
    case "webhooks:response":
      return {
        bundles: incoming.map((b) => {
          const q = paramsOf(b);
          const body = (() => { const p = parseJsonLoose(q.body); return (p && typeof p === "object") ? p : {}; })() as Record<string, unknown>;
          const composeText = (() => {
            for (const arr of Array.from(ctx.outputs.values()).reverse()) {
              const t = (arr?.[0] as Record<string, unknown> | undefined)?.text;
              if (typeof t === "string" && t.trim()) return t;
            }
            return "";
          })();
          const summary = asString(q.summary ?? ctx.vars.summary ?? composeText ?? "");
          const writtenRecordId = asString(q.writtenRecordId ?? ctx.vars.writtenRecordId ?? "");
          const payloadTested = q.payloadTested ?? body.payloadTested ?? ctx.vars.payloadTested ?? {};
          const counts = q.counts ?? body.counts ?? ctx.vars.counts ?? {};
          return {
            status: asNumber(q.status, 200),
            body: { ...body, summary, writtenRecordId, payloadTested, counts },
            summary,
            writtenRecordId,
            payloadTested,
            counts,
            sent: true,
          };
        }),
        operations: incoming.length || 1,
      };
    case "http:request": {
      const out: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        const res = await proxyHttp({
          data: {
            url: asString(q.url),
            method: asString(q.method || "GET"),
            headers: asString(q.headers || ""),
            body: asString(q.body || ""),
          },
        });
        if (!res.ok) throw new Error(res.error);
        out.push({ status: res.status, headers: res.headers, body: parseJsonLoose(res.bodyText) });
      }
      return { bundles: out, operations: out.length };
    }
    case "browser:read":
    case "browser:fill":
    case "browser:click":
    case "browser:search":
    case "browser:scrape": {
      const action = key.slice("browser:".length) as "read" | "fill" | "click" | "search" | "scrape";
      const out: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        const query = asString(q.query);
        const url =
          action === "search" && !asString(q.url)
            ? `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
            : asString(q.url);
        const res = await browserAct({
          data: {
            url,
            action,
            fields: asString(q.fields || ""),
            button: asString(q.button || ""),
            target: asString(q.target || ""),
            query,
            selector: asString(q.selector || ""),
          },
        });
        if (!res.ok) throw new Error(res.error || "The page action failed");
        out.push({ ...res });
      }
      return { bundles: out, operations: out.length };
    }
    case "json:parse":
      return {
        bundles: (incoming.length ? incoming : [{}]).map((b) => {
          const raw = paramsOf(b).json ?? b;
          const data = parseJsonLoose(typeof raw === "string" ? raw : JSON.stringify(raw));
          return { data };
        }),
        operations: 1,
      };
    case "json:create":
      return {
        bundles: (incoming.length ? incoming : [{}]).map((b) => ({
          json: JSON.stringify(paramsOf(b).value ?? b),
        })),
        operations: 1,
      };
    case "tools:use": {
      const name = asString(p.name);
      const tool = ctx.customTools.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!tool) throw new Error(`No saved tool named ${name}`);
      if (ctx.depth >= 2) throw new Error("A saved tool cannot call another tool more than twice");
      const nested: Scenario = {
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
        scenario: nested,
        triggerPayload: paramsOf(first),
        workspace: ctx.workspace,
        stores: ctx.stores,
        webhooks: ctx.webhooks,
        connections: ctx.connections,
        agents: ctx.agents,
        customTools: ctx.customTools,
        scenarios: ctx.scenarios,
        depth: ctx.depth + 1,
        dry: ctx.dry,
      });
      ctx.workspace = result.workspace;
      ctx.stores = result.stores;
      ctx.webhooks = result.webhooks;
      if (result.execution.status === "error") {
        throw new Error(result.execution.steps.find((step) => step.status === "error")?.error || "Saved tool failed");
      }
      const last = [...result.execution.steps].reverse().find((step) => step.status === "success" && step.output != null);
      const bundles = Array.isArray(last?.output) ? (last.output as Bundle[]) : [{ tool: tool.name, output: last?.output ?? null }];
      return { bundles, operations: result.execution.operations };
    }
     case "tools:setvar": {
       const name = asString(p.name);
       const merged: Record<string, unknown> = { ...(ctx.triggerBundle ?? {}), ...ctx.vars };
       const allBundles = Object.values(ctx.outputs).flat();
       for (const b of allBundles) {
         if (b && typeof b === "object") {
           for (const [k, v] of Object.entries(b as Record<string, unknown>)) if (v !== "" && v != null) merged[k] = v;
         }
       }
       Object.assign(merged, ctx.vars);
       const value = interpolate(node.params.value, { byNumber: ctx.byNumber, byId: ctx.byId, vars: merged });
       const base = incoming.length ? incoming[0] : {};
       ctx.vars[name] = value;
       return { bundles: [{ ...base, variable: name, value }], operations: 1 };
     }
    case "tools:getvar": {
       const name = asString(p.name);
       return { bundles: [{ ...(incoming.length ? incoming[0] : {}), variable: name, value: ctx.vars[name] ?? null }], operations: 1 };
    }
    case "tools:sleep": {
      const ms = Math.min(Math.max(asNumber(p.ms, 250), 0), 3000);
      await new Promise((r) => setTimeout(r, ms));
      return { bundles: incoming.length ? incoming.map((b) => ({ ...b, slept: ms })) : [{ slept: ms }], operations: 1 };
    }
    case "tools:compose":
      return {
        bundles: (incoming.length ? incoming : [{}]).map((b) => {
          const template = paramsOf(b).template;
          const text = interpolate(template, { byNumber: ctx.byNumber, byId: ctx.byId, vars: ctx.vars });
          return { text: text == null ? "" : (typeof text === "string" ? text : JSON.stringify(text)) };
        }),
        operations: 1,
      };
    case "tools:throw":
      throw new Error(asString(p.message || "Intentional failure"));
    case "tools:commit":
      ctx.storeCheckpoint = clone(ctx.stores);
      return { bundles: incoming.length ? incoming : [first], operations: 1 };
    case "tools:rollback":
      ctx.stores = clone(ctx.storeCheckpoint);
      return { bundles: incoming.length ? incoming : [first], operations: 1 };
    case "tools:increment": {
      const name = asString(p.name);
      const next = asNumber(ctx.vars[name], 0) + asNumber(p.by, 1);
      ctx.vars[name] = next;
      return { bundles: [{ name, value: next }], operations: 1 };
    }
      case "tools:setvars": {
        const raw = p.values ?? node.params.values;
        const base = typeof raw === "string" ? parseJsonLoose(raw) : raw;
        const data = asRecord(base);
        const resolved: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
          if (value && typeof value === "object" && !Array.isArray(value) && "from" in (value as Record<string, unknown>)) {
            const from = String((value as Record<string, unknown>).from ?? "");
            const def = (value as Record<string, unknown>).default;
            let v: unknown = from.includes("{{") ? interpolate(from, { byNumber: ctx.byNumber, byId: ctx.byId, vars: ctx.vars }) : undefined;
            if (v == null) v = evalExpr(from, { byNumber: ctx.byNumber, byId: ctx.byId, vars: ctx.vars });
            if (v == null || v === "") v = def;
            resolved[key] = v;
            ctx.vars[key] = v;
          } else {
            let v: unknown = value;
            if (typeof v === "string") {
              const interpolated = interpolate(v, { byNumber: ctx.byNumber, byId: ctx.byId, vars: ctx.vars });
              if (interpolated != null && interpolated !== v) v = interpolated;
              else {
                const ev = evalExpr(v, { byNumber: ctx.byNumber, byId: ctx.byId, vars: ctx.vars });
                if (ev !== undefined) v = ev;
              }
              if (typeof v === "string" && /\{\{/.test(v)) v = null;
            }
            if (v === undefined) v = null;
            resolved[key] = v;
            ctx.vars[key] = v;
          }
        }
        return { bundles: [{ set: Object.keys(resolved).length, values: resolved }], operations: 1 };
      }
    case "tools:call": {
      const name = asString(p.name);
      const target = ctx.scenarios.find((item) => item.id === name || item.name.toLowerCase() === name.toLowerCase());
      if (!target) throw new Error(`No scenario named ${name}`);
      if (target.id === ctx.scenarioId) throw new Error("A scenario cannot call itself");
      if (ctx.depth >= 2) throw new Error("A scenario cannot call another scenario more than twice");
      const result = await runScenario({
        scenario: target,
        triggerPayload: paramsOf(first),
        workspace: ctx.workspace,
        stores: ctx.stores,
        webhooks: ctx.webhooks,
        connections: ctx.connections,
        agents: ctx.agents,
        customTools: ctx.customTools,
        scenarios: ctx.scenarios,
        depth: ctx.depth + 1,
        dry: ctx.dry,
      });
      ctx.workspace = result.workspace;
      ctx.stores = result.stores;
      ctx.webhooks = result.webhooks;
      if (result.execution.status === "error" || result.execution.status === "incomplete") {
        throw new Error(result.execution.steps.find((step) => step.status === "error")?.error || "Called scenario failed");
      }
      const last = [...result.execution.steps].reverse().find((step) => step.status === "success" && step.output != null);
      const bundles = Array.isArray(last?.output) ? (last.output as Bundle[]) : [{ scenario: target.name, output: last?.output ?? null }];
      return { bundles, operations: result.execution.operations };
    }
    case "flow:numeric": {
      const fn = asString(p.fn || "sum");
      const field = asString(p.field);
      const values = (incoming.length ? incoming : [first]).map((bundle) => {
        if (!field) return asNumber(bundle);
        const v = getPath(bundle, field);
        if ((fn === "count" || fn === "increment") && Array.isArray(v)) return v.length;
        return asNumber(v);
      });
      let result = 0;
      if (fn === "count" || fn === "increment") result = field ? values.reduce((t, n) => t + n, 0) : (incoming.length ? incoming.length : 1);
      else if (fn === "avg") result = values.length ? values.reduce((total, n) => total + n, 0) / values.length : 0;
      else if (fn === "min") result = values.length ? Math.min(...values) : 0;
      else if (fn === "max") result = values.length ? Math.max(...values) : 0;
      else result = values.reduce((total, n) => total + n, 0);
      return { bundles: [{ fn, field, result, count: values.length }], operations: 1 };
    }
    case "flow:textagg": {
      const field = asString(p.field);
      const separator = p.separator == null ? ", " : asString(p.separator);
      const parts = (incoming.length ? incoming : [first]).map((bundle) => asString(field ? getPath(bundle, field) : bundle));
      return { bundles: [{ text: parts.join(separator), count: parts.length }], operations: 1 };
    }
    case "csv:parse": {
      const rows = parseCsv(asString(p.text));
      return { bundles: [{ rows, count: rows.length }], operations: 1 };
    }
    case "csv:create": {
      const rows = asArray(p.rows).map((row) => asRecord(row));
      return { bundles: [{ csv: toCsv(rows), count: rows.length }], operations: 1 };
    }
    case "flow:router":
      return { bundles: incoming.length ? incoming : [first], operations: 0 };
     case "flow:iterator": {
       let arr: unknown = p.array;
       if (typeof arr === "string" && ctx.outputs.has(arr)) arr = ctx.outputs.get(arr);
       if (!Array.isArray(arr)) arr = getPathSafe(first, "items") ?? incoming;
       const bundles = asArray(arr).map((item, index) => ({
        item,
        ...(item && typeof item === "object" ? (item as Bundle) : { value: item }),
        index,
        __total: (arr as unknown[]).length,
      }));
      return { bundles: bundles.length ? bundles : [], operations: 1 };
    }
    case "flow:aggregator": {
      const target = asString(p.target || "items");
      const source = asString(p.source);
      let items = incoming;
      if (source) {
        if (ctx.outputs.has(source)) {
          const from = ctx.outputs.get(source);
          if (from) items = from;
        } else {
          const num = Number(source);
          const id = Object.entries(ctx.numbers).find(([, n]) => n === num)?.[0];
          if (id) {
            const from = ctx.outputs.get(id);
            if (from) items = from;
          } else {
            const from = ctx.outputs.get(source);
            if (from) items = from;
          }
        }
      }
      return { bundles: [{ [target]: items, count: items.length }], operations: 1 };
    }
    case "flow:repeater": {
      const times = Math.min(Math.max(asNumber(p.times, 3), 1), 20);
      return {
        bundles: Array.from({ length: times }, (_, i) => ({ i: i + 1, times })),
        operations: 1,
      };
    }
    case "flow:break":
      return { bundles: incoming.length ? incoming : [first], operations: 1, halt: true };
    case "text:replace":
      return {
        bundles: (incoming.length ? incoming : [{}]).map((b) => {
          const q = paramsOf(b);
          return { text: asString(q.text).split(asString(q.find)).join(asString(q.replace)) };
        }),
        operations: 1,
      };
    case "text:split":
      return {
        bundles: (incoming.length ? incoming : [{}]).map((b) => {
          const q = paramsOf(b);
          return { parts: asString(q.text).split(asString(q.separator || ",")) };
        }),
        operations: 1,
      };
    case "text:html":
      return {
        bundles: (incoming.length ? incoming : [{}]).map((b) => ({
          text: asString(paramsOf(b).html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        })),
        operations: 1,
      };
     case "datastore:add": {
       const store = ensureStore(ctx.stores, asString(p.store || "leads"));
       // merge all prior bundles for field resolution
       const allBundles = Object.values(ctx.outputs).flat();
       const defaults: Record<string, unknown> = { ...(ctx.triggerBundle ?? {}) };
       for (const b of allBundles) {
         if (b && typeof b === "object") {
           const rec = b as Record<string, unknown>;
           for (const [k, v] of Object.entries(rec)) {
             if (v !== "" && v != null) defaults[k] = v;
           }

         }
       }
       Object.assign(defaults, ctx.vars);
       const merged: Record<string, unknown> = { ...defaults };
       const lastOutputBundle = Array.from(ctx.outputs.values()).at(-1)?.[0] ?? {};
       for (const [k, v] of Object.entries(lastOutputBundle)) {
         if (v !== "" && v != null) merged[k] = v;
       }
       const recCtx = { byNumber: { 0: merged, ...ctx.byNumber }, byId: ctx.byId, vars: ctx.vars };
       const rawRecord = node.params.record;
       const interpolated = interpolate(rawRecord, recCtx);
       const rec = asRecord(typeof interpolated === "string" ? parseJsonLoose(interpolated) : interpolated);
       rec._id = rec._id ?? uid("rec");
       rec._at = now;
       if (store.uniqueKey) {
        const k = store.uniqueKey;
        const val = rec[k];
        if (val != null && store.records.some((r) => String(r[k]) === String(val))) {
          throw new Error(`Duplicate ${k}: ${String(val)}`);
        }
      }
      store.records.unshift(rec);
      store.keys = Array.from(new Set([...store.keys, ...Object.keys(rec)]));
      return { bundles: [{ id: rec._id, stored: true, record: rec }], operations: 1 };
    }
    case "datastore:get": {
      const store = ensureStore(ctx.stores, asString(p.store || "leads"));
      const q = asString(p.query);
      let records = store.records;
      if (q.includes("=")) {
        const [k, v] = q.split("=").map((s) => s.trim());
        records = records.filter((r) => String(r[k]) === v);
      }
      return { bundles: [{ records, count: records.length }], operations: 1 };
    }
    case "datastore:search": {
      const store = ensureStore(ctx.stores, asString(p.store || "leads"));
      const q = asString(p.query);
      let records = store.records;
      if (q.includes("=")) {
        const [k, v] = q.split("=").map((s) => s.trim());
        records = records.filter((r) => String(r[k]) === v);
      }
      return {
        bundles: records.map((record, i) => ({ ...record, __index: i, __total: records.length })),
        operations: 1,
      };
    }
    case "knowledge:index": {
      const store = ensureStore(ctx.stores, asString(p.store || "knowledge"));
      const chunks = chunkText(asString(p.text), asNumber(p.chunkSize, 800));
      for (const chunk of chunks) {
        store.records.push({ chunk, _id: uid("rec"), _at: now } as Record<string, unknown>);
      }
      if (chunks.length) store.keys = Array.from(new Set([...store.keys, "chunk"]));
      return { bundles: [{ stored: true, chunks: chunks.length, store: store.name }], operations: 1 };
    }
    case "knowledge:retrieve": {
      const store = ensureStore(ctx.stores, asString(p.store || "knowledge"));
      const docs = store.records.map((record) => {
        const preferred = record.chunk ?? record.text ?? record.value;
        if (typeof preferred === "string" && preferred.trim()) return preferred;
        const clean: Record<string, unknown> = { ...record };
        delete clean._id;
        delete clean._at;
        return JSON.stringify(clean);
      });
      const hits = searchChunks(asString(p.query), docs, asNumber(p.limit, 3));
      return {
        bundles: [{ count: hits.length, query: asString(p.query), results: hits.map((hit) => ({ text: hit.text, score: hit.score })) }],
        operations: 1,
      };
    }
    case "datastore:update": {
      const store = ensureStore(ctx.stores, asString(p.store || "leads"));
      const index = asNumber(p.index, 0);
      if (store.records[index]) Object.assign(store.records[index], asRecord(p.record));
      return { bundles: [{ updated: true, record: store.records[index] ?? null }], operations: 1 };
    }
    case "datastore:delete": {
      const store = ensureStore(ctx.stores, asString(p.store || "leads"));
      const index = asNumber(p.index, 0);
      const [removed] = store.records.splice(index, 1);
      return { bundles: [{ deleted: Boolean(removed), record: removed ?? null }], operations: 1 };
    }
    case "grok:complete": {
      const out: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        out.push({ text: await llmText(ctx, q, "grok"), provider: "grok" });
      }
      return { bundles: out, operations: out.length };
    }
    case "openai:complete":
    case "gemini:complete":
    case "llm:complete": {
      const fallback = key.startsWith("gemini") ? "gemini" : key.startsWith("llm") ? "custom" : "openai";
      const out: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        out.push({
          text: await llmText(ctx, q, fallback),
          provider: fallback,
          model: asString(q.model),
        });
      }
      return { bundles: out, operations: out.length };
    }
    case "grok:sentiment": {
      const out: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        const text = await llmText(
          ctx,
          q,
          "grok",
          `Classify sentiment of this text as positive, neutral, or negative. Reply JSON {"sentiment":"...","score":0-1}.\n\n${asString(q.text)}`,
        );
        out.push(asRecord(text.replace(/```json|```/g, "")));
      }
      return { bundles: out, operations: out.length };
    }
    case "grok:extract": {
      const out: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        const text = await llmText(
          ctx,
          q,
          "grok",
          `Extract these fields: ${asString(q.schema)}. Reply JSON only.\n\n${asString(q.text)}`,
        );
        out.push(asRecord(text.replace(/```json|```/g, "")));
      }
      return { bundles: out, operations: out.length };
    }
    case "grok:evaluate": {
      const value = p.value !== undefined && p.value !== "" ? p.value : (first.text ?? first);
      const result = evaluateOutput(value, p.checks);
      return { bundles: [{ ...result, text: typeof value === "string" ? value : JSON.stringify(value ?? "") }], operations: 1 };
    }
    case "slack:send":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "slack", { channel: asString(q.channel || "#general"), text: asString(q.text), at: now });
      }
      return {
        bundles: incoming.map((b) => ({ ok: true, simulated: !ctx.connection?.live, ...paramsOf(b) })),
        operations: incoming.length || 1,
      };
    case "gmail:send":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "gmail", {
          dir: "sent",
        from: ctx.connection?.account || "you@make.local",
          to: asString(q.to),
          subject: asString(q.subject),
          body: asString(q.body),
          at: now,
        });
      }
      return { bundles: [{ sent: true }], operations: 1 };
    case "gmail:search": {
      const q = asString(p.query).toLowerCase();
      let items = ctx.workspace.gmail;
      if (q && q !== "inbox") {
        items = items.filter(
          (m) =>
            m.subject.toLowerCase().includes(q) ||
            m.body.toLowerCase().includes(q) ||
            m.from.toLowerCase().includes(q) ||
            m.dir.toLowerCase().includes(q),
        );
      }
      if (!items.length) {
        items = [
          {
            dir: "inbox",
            from: "lead@acme.io",
            to: "you@company.com",
            subject: "Demo request",
            body: "Can we talk Thursday?",
            at: now,
          },
        ];
      }
      return {
        bundles: items.map((m, i) => ({ ...m, __index: i, __total: items.length })),
        operations: 1,
      };
    }
    case "sheets:addrow":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "sheets", { sheet: asString(q.sheet || "Leads"), row: asRecord(q.row), at: now });
      }
      return { bundles: [{ added: true, row: asNumber(ctx.workspace.sheets.length, 1) }], operations: 1 };
    case "sheets:getrows": {
      const sheet = asString(p.sheet || "Leads");
      const rows = ctx.workspace.sheets.filter((r) => r.sheet === sheet).map((r) => r.row);
      return { bundles: [{ rows, count: rows.length }], operations: 1 };
    }
    case "sheets:search": {
      const sheet = asString(p.sheet || "Leads");
      let rows = ctx.workspace.sheets.filter((r) => r.sheet === sheet).map((r) => r.row);
      const q = asString(p.query);
      if (q.includes("=")) {
        const [k, v] = q.split("=").map((s) => s.trim());
        rows = rows.filter((r) => String(r[k]) === v);
      }
      const bundles = rows.map((row, i) => ({ ...row, __index: i, __total: rows.length }));
      return { bundles, operations: 1 };
    }
    case "discord:send":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "discord", { channel: asString(q.channel || "alerts"), text: asString(q.text), at: now });
      }
      return { bundles: [{ ok: true }], operations: 1 };
    case "airtable:create":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "airtable", { table: asString(q.table || "CRM"), fields: asRecord(q.fields), at: now });
      }
      return { bundles: [{ created: true, id: uid("rec") }], operations: 1 };
    case "airtable:search": {
      const table = asString(p.table || "CRM");
      const formula = asString(p.formula).toLowerCase();
      let records = ctx.workspace.airtable.filter((r) => r.table === table);
      if (formula) {
        records = records.filter((r) => JSON.stringify(r.fields).toLowerCase().includes(formula));
      }
      const bundles = records.map((r, i) => ({ ...r.fields, id: uid("rec"), table: r.table, __index: i, __total: records.length }));
      return { bundles, operations: 1 };
    }
    case "notion:page": {
      const token = (ctx.connection?.secret || "").trim();
      const bundles: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        const title = asString(q.title);
        const content = asString(q.content);
        if (!token) {
          push(ctx.workspace, "notion", { title, content, at: now });
          bundles.push({ id: uid("page"), url: "https://notion.so/local", live: false });
          continue;
        }
        const parent = asString(q.parent);
        if (!parent) throw new Error("Paste the Notion parent page or database ID.");
        const database = asString(q.parentKind) === "database";
        const titleKey = asString(q.titleProperty || "Name") || "Name";
        const titleValue = { title: [{ text: { content: title.slice(0, 2000) } }] };
        const body: Record<string, unknown> = database
          ? { parent: { database_id: parent }, properties: { [titleKey]: titleValue } }
          : {
              parent: { page_id: parent },
              properties: { title: titleValue },
              children: content
                ? [
                    {
                      object: "block",
                      type: "paragraph",
                      paragraph: { rich_text: [{ text: { content: content.slice(0, 2000) } }] },
                    },
                  ]
                : [],
            };
        const created = await vendorCall("https://api.notion.com/v1/pages", "POST", notionHeaders(token), body);
        const record = created && typeof created === "object" ? (created as Record<string, unknown>) : {};
        bundles.push({ id: record.id, url: record.url, live: true });
      }
      return { bundles, operations: bundles.length || 1 };
    }
    case "notion:search": {
      const token = (ctx.connection?.secret || "").trim();
      if (!token) throw new Error("Paste the Notion integration token on the connection.");
      const found = await vendorCall("https://api.notion.com/v1/search", "POST", notionHeaders(token), {
        query: asString(p.query).slice(0, 200),
        page_size: 10,
      });
      const results = found && typeof found === "object" && Array.isArray((found as { results?: unknown }).results)
        ? ((found as { results: Record<string, unknown>[] }).results)
        : [];
      const bundles = results.slice(0, 10).map((item) => ({
        id: item.id,
        url: item.url,
        title: notionTitle(item),
        object: item.object,
      }));
      return { bundles, operations: 1 };
    }
    case "monday:item": {
      const token = (ctx.connection?.secret || "").trim();
      if (!token) throw new Error("Paste the Monday.com API token on the connection.");
      const bundles: Bundle[] = [];
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        const board = asString(q.board);
        if (!/^\d{5,20}$/.test(board)) throw new Error("The Monday board ID should be the number from the board URL.");
        const name = asString(q.name).slice(0, 255);
        if (!name) throw new Error("Item name is required.");
        const data = await mondayCall(token, `mutation { create_item(board_id: ${board}, item_name: ${JSON.stringify(name)}) { id name } }`);
        const item = (data.create_item || {}) as Record<string, unknown>;
        bundles.push({ id: item.id, name: item.name, live: true });
      }
      return { bundles, operations: bundles.length || 1 };
    }
    case "monday:items": {
      const token = (ctx.connection?.secret || "").trim();
      if (!token) throw new Error("Paste the Monday.com API token on the connection.");
      const board = asString(p.board);
      if (!/^\d{5,20}$/.test(board)) throw new Error("The Monday board ID should be the number from the board URL.");
      const data = await mondayCall(
        token,
        `query { boards(ids: [${board}]) { items_page(limit: 25) { items { id name } } } }`,
      );
      const boards = Array.isArray(data.boards) ? (data.boards as Record<string, unknown>[]) : [];
      const page = boards[0]?.items_page as { items?: Record<string, unknown>[] } | undefined;
      const bundles = (page?.items ?? []).map((item) => ({ id: item.id, name: item.name }));
      return { bundles, operations: 1 };
    }
    case "github:issue":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "github", {
          repo: asString(q.repo),
          title: asString(q.title),
          body: asString(q.body),
          at: now,
        });
      }
      return { bundles: [{ number: ctx.workspace.github.length, html_url: "https://github.com/local" }], operations: 1 };
    case "stripe:customer":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "stripe", { type: "customer", amount: 0, email: asString(q.email), at: now });
      }
      return { bundles: [{ id: uid("cus"), email: asString(p.email) }], operations: 1 };
    case "hubspot:contact":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "hubspot", { email: asString(q.email), name: asString(q.name), at: now });
      }
      return { bundles: [{ id: uid("hs") }], operations: 1 };
    case "hubspot:search": {
      const q = asString(p.query).toLowerCase();
      let items = ctx.workspace.hubspot;
      if (q) items = items.filter((c) => c.email.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
      return {
        bundles: items.map((c, i) => ({ ...c, __index: i, __total: items.length })),
        operations: 1,
      };
    }
    case "rss:watch": {
      const url = asString(p.url);
      if (url) {
        const res = await proxyHttp({ data: { url, method: "GET" } });
        if (res.ok) {
          const raw = typeof res.bodyText === "string" ? res.bodyText : "";
          const items = [...raw.matchAll(/<title>([^<]+)<\/title>/g)].slice(1, 6).map((m, i) => ({
            title: m[1],
            index: i,
            source: url,
          }));
          return { bundles: items.length ? items : [{ title: "No items", source: url }], operations: 1 };
        }
      }
      return { bundles: [{ title: "Sample RSS item", link: "https://example.com", published: now }], operations: 1 };
    }
    case "telegram:send":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "telegram", { chat: asString(q.chat), text: asString(q.text), at: now });
      }
      return { bundles: [{ ok: true }], operations: 1 };
    case "trello:card":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "trello", { list: asString(q.list), title: asString(q.title), at: now });
      }
      return { bundles: [{ id: uid("card") }], operations: 1 };
    case "gcal:event":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "calendar", { title: asString(q.title), start: asString(q.start || now), at: now });
      }
      return { bundles: [{ id: uid("evt") }], operations: 1 };
    case "dropbox:upload":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "dropbox", { path: asString(q.path), name: asString(q.name), at: now });
      }
      return { bundles: [{ path: asString(p.path) }], operations: 1 };
    case "shopify:create":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "shopify", { order: uid("ord"), total: asNumber(q.total), at: now });
      }
      return { bundles: [{ id: uid("ord") }], operations: 1 };
    case "mailchimp:subscribe":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "mailchimp", { list: asString(q.list), email: asString(q.email), at: now });
      }
      return { bundles: [{ status: "subscribed" }], operations: 1 };
    case "asana:task":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "asana", { project: asString(q.project), name: asString(q.name), at: now });
      }
      return { bundles: [{ gid: uid("task") }], operations: 1 };
    case "jira:issue":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "jira", { project: asString(q.project), summary: asString(q.summary), at: now });
      }
      return { bundles: [{ key: `OPS-${ctx.workspace.jira.length}` }], operations: 1 };
    case "x:post":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "x", { text: asString(q.text), at: now });
      }
      return { bundles: [{ id: uid("post") }], operations: 1 };
    case "salesforce:create":
      for (const b of incoming.length ? incoming : [{}]) {
        const q = paramsOf(b);
        push(ctx.workspace, "salesforce", { object: asString(q.object || "Lead"), fields: asRecord(q.fields), at: now });
      }
      return { bundles: [{ id: uid("sf"), success: true }], operations: 1 };
    case "agents:run": {
      const goal = asString(p.goal);
      if (!goal) throw new Error("Goal is required");
      const named = findAgent(ctx, asString(p.agent));
      const text = await llmText(
        ctx,
        {
          ...p,
          prompt: goal,
          system: asString(p.system || named?.system || "You are an operations agent. Answer in plain sentences."),
        },
        named?.provider && named.provider !== "grok" ? named.provider : "grok",
      );
      return {
        bundles: [{ agent: named?.name || asString(p.agent) || "Maia", provider: named?.provider || "grok", text }],
        operations: 1,
      };
    }
    default:
      throw new Error(`No runner for ${key}`);
  }
}

function drySkips(key: string): boolean {
  return (
    key === "agents:run" ||
    key === "http:request" ||
    key.startsWith("browser:") ||
    key === "datastore:add" ||
    key === "datastore:update" ||
    key === "datastore:delete" ||
    key === "tools:use" ||
    key === "tools:call" ||
    key === "tools:sleep" ||
    key === "tools:throw" ||
    key.endsWith(":send") ||
    key.endsWith(":complete") ||
    key === "grok:sentiment" ||
    key === "grok:extract" ||
    key === "sheets:addrow" ||
    key === "airtable:create" ||
    key === "notion:page" ||
    key === "monday:item" ||
    key === "github:issue" ||
    key === "stripe:customer" ||
    key === "hubspot:contact" ||
    key === "trello:card" ||
    key === "gcal:event" ||
    key === "dropbox:upload" ||
    key === "shopify:create" ||
    key === "mailchimp:subscribe" ||
    key === "asana:task" ||
    key === "jira:issue" ||
    key === "x:post" ||
    key === "salesforce:create" ||
    key === "rss:watch"
  );
}

function getPathSafe(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== "object") return undefined;
  return (obj as Record<string, unknown>)[path];
}

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
        continue;
      }
      if (c === '"') {
        quoted = false;
        continue;
      }
      cur += c;
      continue;
    }
    if (c === '"') {
      quoted = true;
      continue;
    }
    if (c === ",") {
      row.push(cur);
      cur = "";
      continue;
    }
    if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      cur = "";
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      continue;
    }
    cur += c;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  if (!rows.length) return [];
  const headers = rows[0].map((header, index) => header.trim() || `col${index + 1}`);
  return rows.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = cells[index] ?? "";
    });
    return record;
  });
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (value: unknown) => {
    const text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return [headers.join(","), ...rows.map((row) => headers.map((header) => cell(row[header])).join(","))].join("\n");
}

function triggerNodes(scenario: Scenario): ModuleNode[] {
  const incoming = new Set(scenario.edges.map((e) => e.to));
  const roots = scenario.modules.filter((m) => !incoming.has(m.id));
  if (roots.length) return roots;
  return scenario.modules.slice(0, 1);
}

function samplePayload(node: ModuleNode, override?: unknown): Bundle {
  if (override && typeof override === "object") {
    if (node.appId === "webhooks") {
      return { method: "POST", headers: { "content-type": "application/json" }, body: override as Bundle };
    }
    return override as Bundle;
  }
  const def = getModule(node.appId, node.moduleId);
  return clone((def?.sample ?? { triggered: true }) as Bundle);
}


export function numberModules(scenario: Scenario): Record<string, number> {
  const nums: Record<string, number> = {};
  const incoming = new Set(scenario.edges.map((e) => e.to));
  const roots = scenario.modules.filter((m) => !incoming.has(m.id));
  const seen = new Set<string>();
  const queue = [...roots];
  let n = 1;
  while (queue.length) {
    const node = queue.shift()!;
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    nums[node.id] = n++;
    for (const e of scenario.edges.filter((x) => x.from === node.id)) {
      const next = scenario.modules.find((m) => m.id === e.to);
      if (next) queue.push(next);
    }
  }
  for (const m of scenario.modules) if (!nums[m.id]) nums[m.id] = n++;
  return nums;
}

export async function runScenario(input: RunInput): Promise<RunResult> {
  const scenario = input.scenario;
  const startedAt = new Date().toISOString();
  const steps: StepLog[] = [];
  const ctx: Ctx = {
    byNumber: {},
    byId: {},
    vars: {},
    numbers: numberModules(scenario),
    workspace: clone(input.workspace),
    stores: clone(input.stores),
    storeCheckpoint: clone(input.stores),
    webhooks: clone(input.webhooks),
    connections: input.connections ?? [],
    agents: clone(input.agents ?? []),
    customTools: clone(input.customTools ?? []),
    scenarios: input.scenarios ?? [],
    scenarioId: scenario.id,
    depth: input.depth ?? 0,
    dry: input.dry === true,
     outputs: new Map(),
     triggerBundle: {},
  };
  let operations = 0;
  let failed = false;
  let incomplete = false;
  let resume: Execution["resume"];

  async function followEdges(node: ModuleNode, bundles: Bundle[]) {
    const edges = scenario.edges.filter((e) => e.from === node.id);
    const errorEdges = edges.filter((e) => e.kind === "error");
    const fallbackEdges = edges.filter((e) => e.kind === "fallback");
    const normalEdges = edges.filter((e) => e.kind !== "error" && e.kind !== "fallback");
    const matched = new Set<number>();

    for (const edge of normalEdges) {
      const next = scenario.modules.find((m) => m.id === edge.to);
      if (!next) continue;
      const passed: Bundle[] = [];
      bundles.forEach((b, i) => {
        if (matched.has(i)) return;
        const ok = matchEdge(edge, {
          byNumber: { ...ctx.byNumber, [ctx.numbers[node.id]]: b },
          byId: { ...ctx.byId, [node.id]: b },
          vars: ctx.vars,
        });
        if (ok) {
          passed.push(b);
          matched.add(i);
        }
      });
      if (!passed.length) {
        const skip: StepLog = {
          moduleId: next.id,
          appId: next.appId,
          moduleName: getModule(next.appId, next.moduleId)?.name ?? next.moduleId,
          status: "skipped",
          input: bundles,
          output: null,
          durationMs: 0,
          operations: 0,
        };
        steps.push(skip);
        input.hooks?.onStep?.(skip, { moduleId: next.id, status: "skipped" });
        continue;
      }
      await runNode(next, passed);
    }

    if (fallbackEdges.length) {
      const leftover = bundles.filter((_, i) => !matched.has(i));
      for (const edge of fallbackEdges) {
        const next = scenario.modules.find((m) => m.id === edge.to);
        if (!next) continue;
        if (!leftover.length) {
          const skip: StepLog = {
            moduleId: next.id,
            appId: next.appId,
            moduleName: getModule(next.appId, next.moduleId)?.name ?? next.moduleId,
            status: "skipped",
            input: bundles,
            output: null,
            durationMs: 0,
            operations: 0,
          };
          steps.push(skip);
          input.hooks?.onStep?.(skip, { moduleId: next.id, status: "skipped" });
          continue;
        }
        await runNode(next, leftover);
      }
    }

    return errorEdges;
  }

  async function runNode(node: ModuleNode, incoming: Bundle[]) {
    const def = getModule(node.appId, node.moduleId);
    const t0 = performance.now();
    const attempts = node.errorHandler === "retry" ? Math.min(Math.max(node.retries ?? 3, 1), 8) : 1;
    input.hooks?.onStep?.(
      {
        moduleId: node.id,
        appId: node.appId,
        moduleName: def?.name ?? node.moduleId,
        status: "running",
        input: incoming,
        output: null,
        durationMs: 0,
        operations: 0,
      },
      { moduleId: node.id, status: "running" },
    );

    let lastErr: unknown;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        ctx.connection = resolveConnection(node, ctx.connections);
        const result = await executeModule(node, incoming, ctx);
        result.bundles = stamp(result.bundles, ctx.connection);
        const durationMs = Math.round(performance.now() - t0);
        operations += result.operations;
        const last = result.bundles[0] ?? {};
        ctx.byId[node.id] = last;
        ctx.byNumber[ctx.numbers[node.id] ?? 0] = last;
        ctx.outputs.set(node.id, result.bundles);
        const step: StepLog = {
          moduleId: node.id,
          appId: node.appId,
          moduleName: def?.name ?? node.moduleId,
          status: "success",
          input: incoming,
          output: result.bundles,
          durationMs,
          operations: result.operations,
          bundleCount: result.bundles.length,
          cycle: attempt,
        };
        steps.push(step);
        input.hooks?.onStep?.(step, { moduleId: node.id, status: "success" });
        if (result.halt) return;
        await followEdges(node, result.bundles);
        return;
      } catch (err) {
        lastErr = err;
      }
    }

    const message = lastErr instanceof Error ? lastErr.message : "Module failed";
    const durationMs = Math.round(performance.now() - t0);
    const mode = node.errorHandler ?? "stop";

    if (mode === "ignore") {
      const output = incoming.map((b) => ({ ...b, __ignored: true, error: message }));
      const step: StepLog = {
        moduleId: node.id,
        appId: node.appId,
        moduleName: def?.name ?? node.moduleId,
        status: "ignored",
        input: incoming,
        output,
        error: message,
        durationMs,
        operations: 0,
      };
      steps.push(step);
      input.hooks?.onStep?.(step, { moduleId: node.id, status: "ignored" });
      ctx.outputs.set(node.id, output);
      await followEdges(node, output);
      return;
    }

    if (mode === "resume") {
      const raw = node.resumeWith?.trim();
      let fallback: Bundle = { resumed: true, error: message };
      if (raw) {
        const parsed = parseJsonLoose(raw);
        fallback =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? { ...(parsed as Bundle), resumed: true, error: message }
            : { value: raw, resumed: true, error: message };
      }
      const step: StepLog = {
        moduleId: node.id,
        appId: node.appId,
        moduleName: def?.name ?? node.moduleId,
        status: "success",
        input: incoming,
        output: [fallback],
        error: message,
        durationMs,
        operations: 0,
      };
      steps.push(step);
      input.hooks?.onStep?.(step, { moduleId: node.id, status: "success" });
      ctx.byId[node.id] = fallback;
      ctx.byNumber[ctx.numbers[node.id] ?? 0] = fallback;
      ctx.outputs.set(node.id, [fallback]);
      await followEdges(node, [fallback]);
      return;
    }

    const errorEdges = scenario.edges.filter((e) => e.from === node.id && e.kind === "error");
    if (mode === "route" && errorEdges.length) {
      const step: StepLog = {
        moduleId: node.id,
        appId: node.appId,
        moduleName: def?.name ?? node.moduleId,
        status: "error",
        input: incoming,
        output: null,
        error: message,
        durationMs,
        operations: 0,
      };
      steps.push(step);
      input.hooks?.onStep?.(step, { moduleId: node.id, status: "error" });
      const payload = [{ error: message, input: incoming }];
      for (const edge of errorEdges) {
        const next = scenario.modules.find((m) => m.id === edge.to);
        if (next) await runNode(next, payload);
      }
      return;
    }

    failed = true;
    incomplete = mode === "stop";
    resume = { moduleId: node.id, incoming };
    const step: StepLog = {
      moduleId: node.id,
      appId: node.appId,
      moduleName: def?.name ?? node.moduleId,
      status: "error",
      input: incoming,
      output: null,
      error: message,
      durationMs,
      operations: 0,
    };
    steps.push(step);
    input.hooks?.onStep?.(step, { moduleId: node.id, status: "error" });
  }

  if (input.startFrom) {
    const node = scenario.modules.find((m) => m.id === input.startFrom?.moduleId);
    if (node) await runNode(node, input.startFrom.incoming);
  } else {
    const roots = triggerNodes(scenario);
     for (const root of roots) {
       const payload = samplePayload(root, input.triggerPayload);
       ctx.triggerBundle = payload;
       await runNode(root, [payload]);
     }
  }

  const finishedAt = new Date().toISOString();
  const execution: Execution = {
    id: uid("run"),
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    status: incomplete ? "incomplete" : failed ? "error" : "success",
    startedAt,
    finishedAt,
    operations,
    steps,
    resume: incomplete ? resume : undefined,
  };
  return {
    execution,
    workspace: ctx.workspace,
    stores: ctx.stores,
    webhooks: ctx.webhooks,
  };
}
