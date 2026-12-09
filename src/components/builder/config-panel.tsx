import { useState } from "react";
import { Copy, Trash2, X } from "lucide-react";
import { AppIcon } from "@/components/app-icon";
import { FilterEditor } from "@/components/builder/filter-editor";
import { MapperPanel } from "@/components/builder/mapper-panel";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { getApp, getModule, appNeedsConnection } from "@/lib/make/catalog";
import { numberModules } from "@/lib/make/engine";
import { useMakeStore } from "@/lib/make/store";
import type { ErrorHandlerMode, ModuleNode, RouteEdge, Scenario } from "@/lib/make/types";

export function ConfigPanel({
  scenario,
  node,
  outputs,
  onChange,
  onDelete,
  onClose,
  onClone,
  onEdgeChange,
  onEdgeDelete,
  onAddError,
  onAddFallback,
}: {
  scenario: Scenario;
  node: ModuleNode;
  outputs: Record<string, unknown>;
  onChange: (patch: Partial<ModuleNode>) => void;
  onDelete: () => void;
  onClose: () => void;
  onClone: () => void;
  onEdgeChange: (edgeId: string, patch: Partial<RouteEdge>) => void;
  onEdgeDelete: (edgeId: string) => void;
  onAddError: () => void;
  onAddFallback: () => void;
}) {
  const app = getApp(node.appId);
  const mod = getModule(node.appId, node.moduleId);
  const nums = numberModules(scenario);
  const connectionsAll = useMakeStore((s) => s.connections);
  const connections = connectionsAll.filter((c) => c.appId === node.appId);
  const agents = useMakeStore((s) => s.agents);
  const needsConn = appNeedsConnection(node.appId);
  const incoming = scenario.edges.filter((e) => e.to === node.id);
  const outgoing = scenario.edges.filter((e) => e.from === node.id);
  const [mapField, setMapField] = useState<string | null>(null);
  const predecessors = scenario.modules
    .filter((m) => (nums[m.id] ?? 99) < (nums[node.id] ?? 99))
    .sort((a, b) => (nums[a.id] ?? 0) - (nums[b.id] ?? 0));

  function insert(fieldKey: string, token: string) {
    const current = node.params[fieldKey];
    const str = current == null ? "" : String(current);
    onChange({ params: { ...node.params, [fieldKey]: str + token } });
  }

  function determine() {
    const fromRun = outputs[node.id];
    const sample = fromRun ?? getModule(node.appId, node.moduleId)?.sample ?? {};
    onChange({ dataStructure: sample });
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-start justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <AppIcon appId={node.appId} size={36} />
          <div>
            <p className="text-sm font-semibold">{mod?.name}</p>
            <p className="text-xs text-subtle">
              {app?.name} · #{nums[node.id]}
            </p>
          </div>
        </div>
        <button type="button" className="size-9 rounded-sm hover:bg-sunken" onClick={onClose} aria-label="Close">
          <X className="mx-auto size-4" />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <p className="text-xs leading-relaxed text-muted">{mod?.description}</p>
        {needsConn ? (
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium">Connection</span>
            <select
              className="h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
              value={node.connectionId ?? ""}
              onChange={(e) => onChange({ connectionId: e.target.value || undefined })}
            >
              <option value="">{connections.length ? "Use first valid connection" : "No connection — add one"}</option>
              {connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.account}
                  {c.status === "error" ? " (invalid)" : ""}
                </option>
              ))}
            </select>
            {!connections.length ? (
              <span className="mt-1 block text-[11px] text-warning">Add a {app?.name} connection first.</span>
            ) : null}
          </label>
        ) : null}
        {(mod?.fields ?? []).map((field) => {
          const value = node.params[field.key];
          const str = value == null ? "" : String(value);
          const mappable = field.type === "text" || field.type === "textarea" || field.type === "json";
          return (
            <div key={field.key}>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium">
                  {field.label}
                  {field.required ? <span className="text-danger"> *</span> : null}
                </span>
                {mappable ? (
                  <button
                    type="button"
                    className="text-[11px] font-medium text-primary"
                    onClick={() => setMapField(mapField === field.key ? null : field.key)}
                  >
                    {mapField === field.key ? "Hide mapper" : "Map"}
                  </button>
                ) : null}
              </div>
              {field.key === "source" && node.moduleId === "aggregator" ? (
                <select
                  className="h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
                  value={str}
                  onChange={(e) => onChange({ params: { ...node.params, source: e.target.value } })}
                >
                  <option value="">Incoming route</option>
                  {predecessors.map((m) => (
                    <option key={m.id} value={String(nums[m.id] ?? "")}>
                      #{nums[m.id]} {getModule(m.appId, m.moduleId)?.name}
                    </option>
                  ))}
                </select>
              ) : field.key === "agent" ? (
                <div>
                  <select
                    className="h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
                    value={str}
                    onChange={(e) => {
                      const id = e.target.value;
                      const a = agents.find((x) => x.id === id || x.name === id);
                      if (!a) {
                        onChange({ params: { ...node.params, agent: "" } });
                        return;
                      }
                      onChange({
                        params: {
                          ...node.params,
                          agent: a.name,
                          model: a.model || node.params.model,
                          uri: a.baseUrl || node.params.uri,
                          system: node.params.system || a.system,
                        },
                      });
                    }}
                  >
                    <option value="">None — set URI and key on this module</option>
                    {agents
                      .filter((a) => {
                        const p = a.provider ?? "grok";
                        if (node.appId === "openai") return p === "openai" || p === "custom";
                        if (node.appId === "gemini") return p === "gemini";
                        if (node.appId === "llm") return p === "custom" || p === "openai";
                        if (node.appId === "grok") return p === "grok";
                        return true;
                      })
                      .map((a) => (
                        <option key={a.id} value={a.name}>
                          {a.name} · {a.provider ?? "grok"} · {a.model}
                        </option>
                      ))}
                  </select>
                  <p className="mt-1 text-[11px] text-subtle">
                    Saved on AI agents. The agent’s key is used unless you override API key below.
                  </p>
                </div>
              ) : field.type === "textarea" || field.type === "json" ? (
                <Textarea
                  value={str}
                  placeholder={field.placeholder}
                  onChange={(e) => onChange({ params: { ...node.params, [field.key]: e.target.value } })}
                />
              ) : field.type === "select" ? (
                <select
                  className="h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
                  value={str || String(field.default ?? "")}
                  onChange={(e) => onChange({ params: { ...node.params, [field.key]: e.target.value } })}
                >
                  {(field.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : field.type === "boolean" ? (
                <input
                  type="checkbox"
                  checked={Boolean(value ?? field.default)}
                  onChange={(e) => onChange({ params: { ...node.params, [field.key]: e.target.checked } })}
                />
              ) : (
                <Input
                  type={field.type === "number" ? "number" : field.type === "password" ? "password" : "text"}
                  value={str}
                  placeholder={field.placeholder}
                  onChange={(e) =>
                    onChange({
                      params: {
                        ...node.params,
                        [field.key]: field.type === "number" ? Number(e.target.value) : e.target.value,
                      },
                    })
                  }
                />
              )}
              {field.help ? <span className="mt-1 block text-[11px] text-subtle">{field.help}</span> : null}
              {mapField === field.key ? (
                <div className="mt-2">
                  <MapperPanel
                    modules={predecessors}
                    numbers={nums}
                    outputs={outputs}
                    onPick={(token) => insert(field.key, token)}
                  />
                </div>
              ) : null}
            </div>
          );
        })}

        {node.moduleId === "aggregator" ? (
          <p className="text-[11px] text-subtle">
            Leave source empty to aggregate the incoming route, or type a module number.
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={determine}>
            Determine data structure
          </Button>
          <Button variant="secondary" size="sm" onClick={onClone}>
            <Copy className="size-3.5" />
            Clone
          </Button>
        </div>
        {node.dataStructure ? (
          <p className="text-[11px] text-success">Structure captured. Open Map on a field to pick values.</p>
        ) : null}

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">If this module errors</span>
          <select
            className="h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
            value={node.errorHandler ?? "stop"}
            onChange={(e) => onChange({ errorHandler: e.target.value as ErrorHandlerMode })}
          >
            <option value="stop">Stop and keep incomplete</option>
            <option value="ignore">Ignore and continue</option>
            <option value="retry">Retry</option>
            <option value="route">Run error handler route</option>
            <option value="resume">Resume with a substitute bundle</option>
          </select>
        </label>
        {node.errorHandler === "retry" ? (
          <label className="block text-xs">
            Attempts
            <Input
              className="mt-1"
              type="number"
              value={node.retries ?? 3}
              onChange={(e) => onChange({ retries: Number(e.target.value) || 1 })}
            />
          </label>
        ) : null}
        {node.errorHandler === "route" ? (
          <Button variant="secondary" size="sm" onClick={onAddError}>
            Add error handler module
          </Button>
        ) : null}
        {node.errorHandler === "resume" ? (
          <label className="block text-xs">
            Resume with
            <Textarea
              className="mt-1 font-mono text-xs"
              value={node.resumeWith ?? ""}
              placeholder='{"ok":false}'
              onChange={(e) => onChange({ resumeWith: e.target.value })}
            />
          </label>
        ) : null}
        {node.moduleId === "router" ? (
          <Button variant="secondary" size="sm" onClick={onAddFallback}>
            Add otherwise (fallback) route
          </Button>
        ) : null}

        {incoming.length ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">Incoming routes</p>
            {incoming.map((edge) => (
              <FilterEditor
                key={edge.id}
                edge={edge}
                showKind
                onChange={(p) => onEdgeChange(edge.id, p)}
                onDelete={() => onEdgeDelete(edge.id)}
              />
            ))}
          </div>
        ) : null}

        {outgoing.length ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">Outgoing routes</p>
            {outgoing.map((edge) => (
              <FilterEditor
                key={edge.id}
                edge={edge}
                showKind
                onChange={(p) => onEdgeChange(edge.id, p)}
                onDelete={() => onEdgeDelete(edge.id)}
              />
            ))}
          </div>
        ) : null}

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium">Note</span>
          <Textarea
            value={node.note ?? ""}
            placeholder="Document this module"
            onChange={(e) => onChange({ note: e.target.value })}
          />
        </label>
      </div>
      <div className="border-t border-border p-3">
        <Button variant="danger" className="w-full" onClick={onDelete}>
          <Trash2 className="size-4" />
          Delete module
        </Button>
      </div>
    </div>
  );
}
