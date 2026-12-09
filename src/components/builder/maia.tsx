import { Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { getModule } from "@/lib/make/catalog";
import { uid } from "@/lib/make/ids";
import { maiaChat } from "@/lib/make/server-fns";
import type { ModuleNode, RouteEdge, Scenario, Schedule } from "@/lib/make/types";

type Msg = { role: "user" | "maia"; text: string };

function jsonObjects(text: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === "\\") escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        try {
          const value = JSON.parse(text.slice(start, i + 1)) as unknown;
          if (value && typeof value === "object" && !Array.isArray(value)) out.push(value as Record<string, unknown>);
        } catch {
          /* skip broken objects */
        }
        start = -1;
      }
    }
  }
  return out;
}

function readSchedule(value: unknown): Schedule | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as { type?: string; minutes?: unknown; hour?: unknown; weekday?: unknown };
  if (raw.type === "interval") {
    const minutes = Math.min(10_080, Math.max(1, Number(raw.minutes) || 15));
    return { type: "interval", minutes };
  }
  if (raw.type === "daily") {
    const hour = Math.min(23, Math.max(0, Number(raw.hour) || 9));
    return { type: "daily", hour };
  }
  if (raw.type === "weekly") {
    const weekday = Math.min(6, Math.max(0, Number(raw.weekday) || 1));
    const hour = Math.min(23, Math.max(0, Number(raw.hour) || 9));
    return { type: "weekly", weekday, hour };
  }
  return undefined;
}

function httpParams(value: unknown, step: [string, string]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const params = { ...(value as Record<string, unknown>) };
  if (step[0] === "http" && step[1] === "request") {
    if (params.body == null && params.form != null) params.body = params.form;
    if (params.headers != null && typeof params.headers !== "string") params.headers = JSON.stringify(params.headers);
    if (params.body != null && typeof params.body !== "string") params.body = JSON.stringify(params.body);
  }
  return params;
}

function pair(value: string): [string, string] | null {
  const bits = value.split("/").map((part) => part.trim()).filter(Boolean);
  if (bits.length !== 2) return null;
  return getModule(bits[0], bits[1]) ? [bits[0], bits[1]] : null;
}

function chatText(text: string) {
  const stripped = text.replace(/```[\s\S]*?```/g, "").trim();
  return stripped || "Draft applied to the canvas.";
}

function applyScenario(
  text: string,
  onApply: (
    modules: ModuleNode[],
    edges: RouteEdge[],
    name?: string,
    description?: string,
    scheduling?: Schedule,
  ) => void,
  onTool?: (tool: { name: string; description: string; modules: ModuleNode[]; edges: RouteEdge[] }) => void,
) {
  const parsed = parseMaiaReply(text);
  if (!parsed) return false;
  onApply(parsed.modules, parsed.edges, parsed.name, parsed.description, parsed.scheduling);
  if (parsed.tool) onTool?.(parsed.tool);
  return parsed.dropped.length
    ? `Applied ${parsed.modules.length} modules. Skipped unknown: ${parsed.dropped.join(", ")}`
    : true;
}

export function parseMaiaReply(text: string): {
  name?: string;
  description?: string;
  scheduling?: Schedule;
  modules: ModuleNode[];
  edges: RouteEdge[];
  dropped: string[];
  tool?: { name: string; description: string; modules: ModuleNode[]; edges: RouteEdge[] };
} | null {
  const objects = jsonObjects(text);
  const wrapped = objects.find((o) => Array.isArray(o.modules));
  const name = typeof wrapped?.name === "string" ? wrapped.name : undefined;
  const description = typeof wrapped?.description === "string" ? wrapped.description : undefined;
  const rawModules = wrapped
    ? (wrapped.modules as { appId?: string; moduleId?: string; x?: number; y?: number; params?: Record<string, unknown> }[])
    : objects.filter((o) => typeof o.appId === "string" && typeof o.moduleId === "string");
  const rawEdges = wrapped
    ? ((wrapped.edges as { from?: unknown; to?: unknown; label?: string }[]) ?? [])
    : objects.filter((o) => o.from != null && o.to != null);
  const built = buildGraph(rawModules, rawEdges);
  const tool = toolFrom(wrapped?.tool);
  const modules = built.modules.length ? built.modules : (tool?.modules ?? []);
  const edges = built.modules.length ? built.edges : (tool?.edges ?? []);
  if (!modules.length) return null;
  return {
    name,
    description,
    scheduling: readSchedule(wrapped?.schedule ?? wrapped?.scheduling),
    modules,
    edges,
    dropped: built.dropped,
    tool,
  };
}

function toolFrom(value: unknown): { name: string; description: string; modules: ModuleNode[]; edges: RouteEdge[] } | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const raw = value as { name?: unknown; description?: unknown; appId?: unknown; moduleId?: unknown; params?: unknown; modules?: unknown; edges?: unknown };
  const modules = Array.isArray(raw.modules)
    ? raw.modules
    : typeof raw.appId === "string" && typeof raw.moduleId === "string"
      ? [{ appId: raw.appId, moduleId: raw.moduleId, params: raw.params }]
      : [];
  const graph = buildGraph(
    modules as { appId?: string; moduleId?: string; params?: unknown }[],
    Array.isArray(raw.edges) ? (raw.edges as { from?: unknown; to?: unknown; label?: string }[]) : [],
  );
  if (!graph.modules.length) return undefined;
  return {
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 80) : "Saved tool",
    description: typeof raw.description === "string" ? raw.description : "",
    modules: graph.modules,
    edges: graph.edges,
  };
}

function buildGraph(
  rawModules: { appId?: string; moduleId?: string; x?: number; y?: number; params?: unknown }[],
  rawEdges: { from?: unknown; to?: unknown; label?: string }[],
) {
  const idOf = (value: string) => value.split("(")[0]?.split(" ")[0]?.trim() ?? "";
  const dropped: string[] = [];
  const modules: ModuleNode[] = [];
  const byRawIndex: string[] = [];
  rawModules.forEach((item) => {
    if (!item || typeof item !== "object") {
      byRawIndex.push("");
      return;
    }
    const m = item as { appId?: string; moduleId?: string; x?: number; y?: number; params?: unknown };
    const rawApp = String(m.appId ?? "");
    const rawModule = String(m.moduleId ?? "");
    const appPair = pair(rawApp);
    const modulePair = pair(rawModule);
    const steps: { appId: string; moduleId: string; params: Record<string, unknown> }[] = [];
    if (appPair && modulePair) {
      steps.push({ appId: appPair[0], moduleId: appPair[1], params: {} });
      steps.push({ appId: modulePair[0], moduleId: modulePair[1], params: httpParams(m.params, modulePair) });
    } else {
      const appId = appPair?.[0] ?? idOf(rawApp);
      const moduleId = appPair?.[1] ?? modulePair?.[1] ?? idOf(rawModule);
      steps.push({ appId, moduleId, params: httpParams(m.params, [appId, moduleId]) });
    }
    for (const step of steps) {
      if (!getModule(step.appId, step.moduleId)) {
        byRawIndex.push("");
        if (step.appId || step.moduleId) dropped.push(`${step.appId}:${step.moduleId}`);
        continue;
      }
      const node: ModuleNode = {
        id: uid("m"),
        appId: step.appId,
        moduleId: step.moduleId,
        x: typeof m.x === "number" ? m.x : 120 + modules.length * 220,
        y: typeof m.y === "number" ? m.y : 220,
        params: step.params,
      };
      byRawIndex.push(node.id);
      modules.push(node);
    }
  });
  const numericEnds = rawEdges.flatMap((e) => [Number(e.from), Number(e.to)]).filter((n) => Number.isInteger(n));
  const oneBased =
    numericEnds.length > 0 &&
    numericEnds.every((n) => n >= 1) &&
    !numericEnds.includes(0) &&
    Math.max(...numericEnds) === modules.length;
  const endId = (value: unknown) => {
    if (typeof value === "number" && Number.isInteger(value)) return byRawIndex[oneBased ? value - 1 : value] ?? "";
    const raw = String(value ?? "").trim();
    if (/^\d+$/.test(raw)) return byRawIndex[oneBased ? Number(raw) - 1 : Number(raw)] ?? "";
    const key = raw.toLowerCase().replaceAll(".", ":");
    return modules.find((m) => m.appId === key || m.moduleId === key || `${m.appId}:${m.moduleId}` === key)?.id ?? "";
  };
  const edges: RouteEdge[] = rawEdges
    .map((e) => ({
      id: uid("e"),
      from: endId(e.from),
      to: endId(e.to),
      label: typeof e.label === "string" ? e.label : undefined,
    }))
    .filter((e) => e.from && e.to && e.from !== e.to);
  if (!edges.length && modules.length > 1) {
    for (let i = 0; i < modules.length - 1; i++) edges.push({ id: uid("e"), from: modules[i].id, to: modules[i + 1].id });
  }
  return { modules, edges, dropped };
}

export function MaiaPanel({
  scenario,
  onApply,
  onTool,
  onRun,
  onClose,
}: {
  scenario: Scenario;
  onApply: (
    modules: ModuleNode[],
    edges: RouteEdge[],
    name?: string,
    description?: string,
    scheduling?: Schedule,
  ) => void;
  onTool?: (tool: { name: string; description: string; modules: ModuleNode[]; edges: RouteEdge[] }) => void;
  onRun?: () => Promise<string>;
  onClose: () => void;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: "maia",
      text: "Describe the job. Maia builds it from this platform’s modules and runs it at once. There is no approval step. A repeat continues only while this site stays open. Maia will not invent an API URL.",
    },
  ]);
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [msgs, busy]);

  async function send() {
    const message = input.trim();
    if (!message || busy) return;
    setInput("");
    setMsgs((m) => [...m, { role: "user", text: message }]);
    setBusy(true);
    const summary = JSON.stringify({
      name: scenario.name,
      modules: scenario.modules.map((m) => ({ appId: m.appId, moduleId: m.moduleId, params: m.params })),
      edges: scenario.edges,
    });
    const history = [...msgs, { role: "user" as const, text: message }]
      .slice(-12)
      .map((m) => `${m.role === "user" ? "User" : "Maia"}: ${m.text}`)
      .join("\n");
    try {
      const res = await maiaChat({ data: { message: history, scenarioSummary: summary } });
      if (!res.ok) {
        setMsgs((m) => [...m, { role: "maia", text: res.error }]);
        return;
      }
      const applied = applyScenario(res.text, onApply, onTool);
      const shown = chatText(res.text);
      const notes: Msg[] = [{ role: "maia", text: shown }];
      if (applied === false) {
        notes.push({ role: "maia", text: "No usable scenario JSON in that reply, so nothing ran." });
      } else {
        if (typeof applied === "string") notes.push({ role: "maia", text: applied });
        if (onRun) {
          notes.push({ role: "maia", text: "Running it now." });
          setMsgs((m) => [...m, ...notes]);
          const outcome = await onRun();
          setMsgs((m) => [...m, { role: "maia", text: outcome }]);
          return;
        }
      }
      setMsgs((m) => [...m, ...notes]);
    } catch (err) {
      setMsgs((m) => [
        ...m,
        { role: "maia", text: err instanceof Error ? err.message : "Chat request failed" },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Maia</h2>
        </div>
        <button type="button" className="size-9 rounded-sm hover:bg-sunken" onClick={onClose} aria-label="Close">
          <X className="mx-auto size-4" />
        </button>
      </div>
      <div ref={thread} className="flex-1 space-y-3 overflow-y-auto p-4">
        {msgs.map((m, i) => (
          <div
            key={i}
            className={`max-w-[90%] rounded-md px-3 py-2 text-sm leading-relaxed ${
              m.role === "user" ? "ml-auto bg-primary text-primary-fg" : "bg-sunken text-fg"
            }`}
          >
            <p className="whitespace-pre-wrap">{m.text}</p>
          </div>
        ))}
        {busy ? <p className="text-xs text-subtle">Maia is building the job…</p> : null}
      </div>
      <form
        className="border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder="e.g. When a webhook receives a lead, post to Slack and add a Sheets row"
          className="min-h-20"
        />
        <Button type="submit" className="mt-2 w-full" disabled={busy}>
          <Send className="size-4" />
          Send
        </Button>
      </form>
    </div>
  );
}
