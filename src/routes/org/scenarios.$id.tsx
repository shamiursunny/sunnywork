import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Clock,
  Copy,
  History,
  Play,
  Redo2,
  Sparkles,
  StickyNote,
  Undo2,
  Wand2,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { toast } from "sonner";
import { ScenarioCanvas } from "@/components/builder/canvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { AccountMenu } from "@/components/org/account-menu";
import { MobileMenuButton } from "@/components/org/shell";
import { getModule } from "@/lib/make/catalog";
import { explainRun } from "@/lib/make/explain";
import { uid } from "@/lib/make/ids";
import { autoAlign, cloneModule, snapshotEdges, snapshotModules, snapshotNotes } from "@/lib/make/layout";
import { useMakeStore } from "@/lib/make/store";
import { preflight, type PreflightIssue } from "@/lib/make/preflight";
import type { Execution, ModuleNode, RouteKind, Scenario, StepLog } from "@/lib/make/types";

const ModulePicker = lazy(() => import("@/components/builder/picker").then((m) => ({ default: m.ModulePicker })));
const MaiaPanel = lazy(() => import("@/components/builder/maia").then((m) => ({ default: m.MaiaPanel })));
const ConfigPanel = lazy(() => import("@/components/builder/config-panel").then((m) => ({ default: m.ConfigPanel })));
const RunInspector = lazy(() => import("@/components/builder/run-inspector").then((m) => ({ default: m.RunInspector })));

export const Route = createFileRoute("/org/scenarios/$id")({
  component: Editor,
});

type Snap = {
  modules: Scenario["modules"];
  edges: Scenario["edges"];
  notes: Scenario["notes"];
};

function Editor() {
  const { id } = Route.useParams();
  const scenario = useMakeStore((s) => s.scenarios.find((x) => x.id === id));
  const updateScenario = useMakeStore((s) => s.updateScenario);
  const run = useMakeStore((s) => s.run);
  const pushVersion = useMakeStore((s) => s.pushVersion);
  const restoreVersion = useMakeStore((s) => s.restoreVersion);
  const lastExec = useMakeStore((s) => s.executions.find((e) => e.scenarioId === id));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [picker, setPicker] = useState<{
    fromId: string | null;
    x: number;
    y: number;
    kind?: RouteKind;
  } | null>(null);
  const [maia, setMaia] = useState(false);
  const [running, setRunning] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, StepLog["status"]>>({});
  const [execution, setExecution] = useState<Execution | null>(null);
  const [checks, setChecks] = useState<PreflightIssue[]>([]);
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [payload, setPayload] = useState(
    '{\n  "name": "Ada Lovelace",\n  "email": "ada@analytical.io",\n  "intent": "demo"\n}',
  );
  const [schedOpen, setSchedOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const undoRef = useRef<Snap[]>([]);
  const redoRef = useRef<Snap[]>([]);

  const outputs = useMemo(() => {
    const map: Record<string, unknown> = {};
    const src = execution ?? lastExec;
    if (!src) return map;
    for (const step of src.steps) {
      if (step.output == null) continue;
      map[step.moduleId] = Array.isArray(step.output) ? step.output[0] : step.output;
    }
    return map;
  }, [execution, lastExec]);

  const selected = scenario?.modules.find((m) => m.id === selectedId) ?? null;
  const right = picker ? "picker" : maia ? "maia" : selected ? "config" : execution ? "run" : null;

  const triggerHint = useMemo(() => {
    const t = scenario?.modules.find((m) => getModule(m.appId, m.moduleId)?.kind === "trigger");
    return t ? getModule(t.appId, t.moduleId)?.name : "No trigger";
  }, [scenario]);

  useEffect(() => {
    undoRef.current = [];
    redoRef.current = [];
  }, [id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redoGraph();
        else undoGraph();
      } else if (meta && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redoGraph();
      } else if (meta && e.key.toLowerCase() === "d") {
        e.preventDefault();
        cloneSelected();
      } else if (meta && e.key.toLowerCase() === "s") {
        e.preventDefault();
        pushVersion(id, "Manual save");
      } else if (!typing && (e.key === "Delete" || e.key === "Backspace")) {
        if (selectedEdgeId) {
          e.preventDefault();
          deleteEdge(selectedEdgeId);
        } else if (selectedId) {
          e.preventDefault();
          deleteSelected();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, selectedId, selectedEdgeId, scenario]);

  if (!scenario) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted">Scenario not found.</p>
        <Button asChild>
          <Link to="/org">Back to scenarios</Link>
        </Button>
      </div>
    );
  }

  const current = scenario;

  function snapOf(sc: Scenario): Snap {
    return {
      modules: snapshotModules(sc.modules),
      edges: snapshotEdges(sc.edges),
      notes: snapshotNotes(sc.notes),
    };
  }

  function record() {
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id);
    if (!sc) return;
    undoRef.current.push(snapOf(sc));
    redoRef.current = [];
  }

  function patch(partial: Partial<Scenario>) {
    updateScenario(id, partial);
  }

  function applySnap(s: Snap) {
    patch({ modules: s.modules, edges: s.edges, notes: s.notes });
  }

  function undoGraph() {
    const prev = undoRef.current.pop();
    if (!prev) return;
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id);
    if (sc) redoRef.current.push(snapOf(sc));
    applySnap(prev);
  }

  function redoGraph() {
    const next = redoRef.current.pop();
    if (!next) return;
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id);
    if (sc) undoRef.current.push(snapOf(sc));
    applySnap(next);
  }

  function addModule(appId: string, moduleId: string) {
    const def = getModule(appId, moduleId);
    const params: Record<string, unknown> = {};
    for (const f of def?.fields ?? []) if (f.default !== undefined) params[f.key] = f.default;
    const conns = useMakeStore.getState().connections.filter((c) => c.appId === appId);
    const conn = conns.find((c) => c.status === "valid") ?? conns[0];
    const node: ModuleNode = {
      id: uid("m"),
      appId,
      moduleId,
      x: picker?.x ?? 120,
      y: picker?.y ?? 200,
      params,
      errorHandler: picker?.kind === "error" ? "route" : undefined,
      connectionId: conn?.id,
    };
    record();
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id) ?? current;
    const edges = [...sc.edges];
    if (picker?.fromId) {
      edges.push({
        id: uid("e"),
        from: picker.fromId,
        to: node.id,
        kind: picker.kind ?? "default",
        label: picker.kind === "error" ? "error" : picker.kind === "fallback" ? "otherwise" : undefined,
      });
      if (picker.kind === "error") {
        patch({
          modules: sc.modules
            .map((m) => (m.id === picker.fromId ? { ...m, errorHandler: "route" as const } : m))
            .concat(node),
          edges,
        });
        setPicker(null);
        setSelectedId(node.id);
        return;
      }
    }
    patch({ modules: [...sc.modules, node], edges });
    setPicker(null);
    setSelectedId(node.id);
  }

  function connectExisting(toId: string) {
    if (!picker?.fromId) return;
    record();
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id) ?? current;
    patch({
      edges: [
        ...sc.edges,
        {
          id: uid("e"),
          from: picker.fromId,
          to: toId,
          kind: picker.kind ?? "default",
          label: picker.kind === "error" ? "error" : undefined,
        },
      ],
    });
    setPicker(null);
  }

  function deleteEdge(edgeId: string) {
    record();
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id) ?? current;
    patch({ edges: sc.edges.filter((e) => e.id !== edgeId) });
    setSelectedEdgeId(null);
  }

  function deleteSelected() {
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id) ?? current;
    const sid = selectedId;
    if (!sid) return;
    record();
    patch({
      modules: sc.modules.filter((m) => m.id !== sid),
      edges: sc.edges.filter((e) => e.from !== sid && e.to !== sid),
    });
    setSelectedId(null);
  }

  function cloneSelected() {
    const sc = useMakeStore.getState().scenarios.find((x) => x.id === id) ?? current;
    const node = sc.modules.find((m) => m.id === selectedId);
    if (!node) return;
    record();
    const copy = cloneModule(node);
    patch({ modules: [...sc.modules, copy] });
    setSelectedId(copy.id);
    toast.success("Module cloned");
  }

  async function runOnce(startFrom?: Execution["resume"], dry = false) {
    const issues = scenario ? preflight(scenario) : [];
    setChecks(issues);
    if (!startFrom && issues.some((issue) => issue.level === "error")) {
      toast.error(issues.find((issue) => issue.level === "error")?.message ?? "Fix the scenario before running.");
      return;
    }
    setRunning(true);
    setStatuses({});
    setExecution(null);
    let parsed: unknown = undefined;
    try {
      parsed = JSON.parse(payload);
    } catch {
      parsed = undefined;
    }
    const exec = startFrom
      ? await run(id, undefined, {
          onStep: (_step, live) => setStatuses((s) => ({ ...s, [live.moduleId]: live.status })),
        }, startFrom)
      : await run(id, parsed, {
          onStep: (_step, live) => setStatuses((s) => ({ ...s, [live.moduleId]: live.status })),
        }, undefined, dry);
    setRunning(false);
    if (exec) {
      setExecution(exec);
      const msg = dry
        ? "Dry run finished. Nothing was sent."
        : exec.status === "success"
          ? `Run complete · ${exec.operations} operations`
          : exec.status === "incomplete"
            ? "Incomplete execution — retry from the failed module"
            : "Run finished with errors";
      if (dry || exec.status === "success") toast.success(msg);
      else toast.error(msg);
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-canvas">
      <header className="relative z-30 shrink-0 border-b border-border bg-surface">
        <div className="flex h-14 items-center gap-2 px-3">
          <MobileMenuButton />
          <Link
            to="/org"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-sm hover:bg-sunken"
            aria-label="Back"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <input
            className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
            value={current.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
          <Badge tone="neutral" className="hidden shrink-0 sm:inline-flex">
            {triggerHint}
          </Badge>
          <button
            type="button"
            onClick={() => patch({ status: current.status === "on" ? "off" : "on" })}
            className={`hidden h-8 shrink-0 items-center rounded-full px-3 text-xs font-medium sm:inline-flex ${
              current.status === "on" ? "bg-success/15 text-success" : "bg-sunken text-muted"
            }`}
          >
            {current.status === "on" ? "On" : "Off"}
          </button>
          <Button size="sm" className="h-11 shrink-0 lg:h-8" onClick={() => void runOnce()} disabled={running}>
            <Play className="size-4" />
            {running ? "Running" : "Run once"}
          </Button>
          <div className="hidden shrink-0 sm:block">
            <AccountMenu compact />
          </div>
        </div>
        <div className="flex items-center gap-1 overflow-x-auto border-t border-border px-3 py-1.5">
        <Button variant="ghost" size="sm" className="shrink-0" onClick={() => void runOnce(undefined, true)} disabled={running}>
          Dry run
        </Button>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={undoGraph} aria-label="Undo">
          <Undo2 className="size-4" />
        </Button>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={redoGraph} aria-label="Redo">
          <Redo2 className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={() => {
            record();
            patch({ modules: autoAlign(current) });
            toast.success("Modules aligned");
          }}
        >
          <Wand2 className="size-4" />
          <span className="hidden lg:inline">Align</span>
        </Button>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={cloneSelected} disabled={!selectedId}>
          <Copy className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0"
          onClick={() => {
            record();
            const note = { id: uid("note"), x: 80, y: 40, text: "" };
            patch({ notes: [...(current.notes ?? []), note] });
          }}
        >
          <StickyNote className="size-4" />
        </Button>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setVersionsOpen(true)}>
          <History className="size-4" />
        </Button>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setSchedOpen(true)}>
          <Clock className="size-4" />
          <span className="hidden lg:inline">Schedule</span>
        </Button>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setMaia(true)}>
          <Sparkles className="size-4" />
          <span className="hidden lg:inline">Maia</span>
        </Button>
        <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setPayloadOpen((v) => !v)}>
          <Zap className="size-4" />
          <span className="hidden lg:inline">Payload</span>
        </Button>
        </div>
      </header>

      {payloadOpen ? (
        <div className="border-b border-border bg-surface px-4 py-3">
          <p className="mb-1 text-xs font-medium">Trigger payload (JSON)</p>
          <Textarea className="font-mono text-xs" value={payload} onChange={(e) => setPayload(e.target.value)} />
        </div>
      ) : null}

      {checks.length ? (
        <div className="border-b border-border bg-surface px-4 py-2">
          <ul className="space-y-1">
            {checks.slice(0, 4).map((issue) => (
              <li key={issue.message} className={`text-xs ${issue.level === "error" ? "text-danger" : "text-muted"}`}>
                {issue.level === "error" ? "Blocked" : "Check"}: {issue.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className={`relative min-h-0 min-w-0 flex-1 ${right ? "max-lg:hidden" : ""}`}>
          <ScenarioCanvas
            scenario={current}
            selectedId={selectedId}
            selectedEdgeId={selectedEdgeId}
            statuses={statuses}
            onSelect={(nid) => {
              setSelectedId(nid);
              if (nid) {
                setPicker(null);
                setSelectedEdgeId(null);
              }
            }}
            onSelectEdge={(eid) => {
              setSelectedEdgeId(eid);
              if (eid) setSelectedId(null);
            }}
            onMoveStart={record}
            onMove={(nid, x, y) =>
              patch({
                modules: current.modules.map((m) => (m.id === nid ? { ...m, x, y } : m)),
              })
            }
            onAddFrom={(fromId, x, y) => setPicker({ fromId, x, y })}
            onBlankAdd={() => setPicker({ fromId: null, x: 160, y: 200 })}
            onDeleteEdge={deleteEdge}
            onRetarget={(edgeId, toId) => {
              record();
              patch({
                edges: current.edges.map((e) => (e.id === edgeId ? { ...e, to: toId } : e)),
              });
              setSelectedEdgeId(null);
              toast.success("Route reconnected");
            }}
            onNoteChange={(nid, text) =>
              patch({ notes: (current.notes ?? []).map((n) => (n.id === nid ? { ...n, text } : n)) })
            }
            onNoteMove={(nid, x, y) =>
              patch({ notes: (current.notes ?? []).map((n) => (n.id === nid ? { ...n, x, y } : n)) })
            }
            onNoteDelete={(nid) => {
              record();
              patch({ notes: (current.notes ?? []).filter((n) => n.id !== nid) });
            }}
          />
        </div>
        {right ? (
          <aside className="flex min-h-0 w-full flex-1 flex-col overflow-hidden border-t border-border bg-surface lg:w-[380px] lg:flex-none lg:border-l lg:border-t-0 [&>*]:min-h-0 [&>*]:flex-1">
            <Suspense fallback={<p className="p-4 text-sm text-muted">Loading…</p>}>
            {picker ? (
              <ModulePicker
                scenario={current}
                fromId={picker.fromId}
                edgeKind={picker.kind}
                onPick={addModule}
                onConnect={picker.fromId ? connectExisting : undefined}
                onClose={() => setPicker(null)}
              />
            ) : maia ? (
              <MaiaPanel
                scenario={current}
                onClose={() => setMaia(false)}
                onTool={(tool) => {
                  useMakeStore.getState().addCustomTool(tool);
                  toast.success(`Saved tool “${tool.name}”`);
                }}
                onApply={(modules, edges, name, description, scheduling) => {
                  record();
                  pushVersion(id, "Before Maia");
                  patch({
                    modules,
                    edges,
                    name: name || current.name,
                    description: description || current.description,
                    ...(scheduling ? { scheduling, status: "on" } : {}),
                  });
                  toast.success(scheduling ? "Maia saved it and turned the schedule on" : "Maia applied the scenario");
                }}
                onRun={async () => {
                  setRunning(true);
                  setStatuses({});
                  const exec = await run(id, undefined, {
                    onStep: (_step, live) => setStatuses((s) => ({ ...s, [live.moduleId]: live.status })),
                  });
                  setRunning(false);
                  if (!exec) return "Run did not start.";
                  setExecution(exec);
                  if (exec.status === "success") return `Finished · ${exec.operations} operations. No approval step.`;
                  const failed = exec.steps.find((step) => step.status === "error")?.error;
                  return failed ? `Finished with errors: ${failed}` : "Finished with errors.";
                }}
              />
            ) : selected ? (
              <ConfigPanel
                scenario={current}
                node={selected}
                outputs={outputs}
                onClose={() => setSelectedId(null)}
                onClone={cloneSelected}
                onChange={(p) =>
                  patch({
                    modules: current.modules.map((m) => (m.id === selected.id ? { ...m, ...p } : m)),
                  })
                }
                onDelete={deleteSelected}
                onEdgeChange={(edgeId, p) =>
                  patch({
                    edges: current.edges.map((e) => (e.id === edgeId ? { ...e, ...p } : e)),
                  })
                }
                onEdgeDelete={deleteEdge}
                onAddError={() =>
                  setPicker({ fromId: selected.id, x: selected.x + 80, y: selected.y + 160, kind: "error" })
                }
                onAddFallback={() =>
                  setPicker({ fromId: selected.id, x: selected.x + 80, y: selected.y + 240, kind: "fallback" })
                }
              />
            ) : execution ? (
              <RunInspector
                execution={execution}
                onClose={() => setExecution(null)}
                onResume={() => {
                  if (execution.resume) void runOnce(execution.resume);
                }}
              />
            ) : null}
            </Suspense>
          </aside>
        ) : null}
      </div>

      {schedOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-lg bg-surface p-5 shadow-[var(--shadow-lift)]">
            <h2 className="font-display text-lg font-semibold">Scheduling</h2>
            <p className="mt-1 text-sm text-muted">
              On scenarios run automatically while this workspace is open.
            </p>
            <div className="mt-4 space-y-2">
              {(
                [
                  { type: "on-demand" as const, label: "On demand" },
                  { type: "interval" as const, label: "At regular intervals" },
                  { type: "daily" as const, label: "Every day" },
                  { type: "weekly" as const, label: "Every week" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  className={`flex h-11 w-full items-center rounded-sm border px-3 text-sm ${
                    current.scheduling.type === opt.type ? "border-primary bg-primary/5" : "border-border"
                  }`}
                  onClick={() =>
                    patch({
                      scheduling:
                        opt.type === "interval"
                          ? { type: "interval", minutes: 60 }
                          : opt.type === "daily"
                            ? { type: "daily", hour: 8 }
                            : opt.type === "weekly"
                              ? { type: "weekly", weekday: 1, hour: 8 }
                              : { type: "on-demand" },
                    })
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {current.scheduling.type === "interval" ? (
              <label className="mt-4 block text-sm">
                Minutes
                <Input
                  className="mt-1"
                  type="number"
                  value={current.scheduling.minutes}
                  onChange={(e) =>
                    patch({
                      scheduling: {
                        type: "interval",
                        minutes: Math.min(10080, Math.max(1, Number(e.target.value) || 15)),
                      },
                    })
                  }
                />
              </label>
            ) : null}
            {current.scheduling.type === "daily" ? (
              <label className="mt-4 block text-sm">
                Hour (0–23)
                <Input
                  className="mt-1"
                  type="number"
                  value={current.scheduling.hour}
                  onChange={(e) =>
                    patch({
                      scheduling: {
                        type: "daily",
                        hour: Math.min(23, Math.max(0, Math.floor(Number(e.target.value)) || 0)),
                      },
                    })
                  }
                />
              </label>
            ) : null}
            {current.scheduling.type === "weekly" ? (
              <div className="mt-4 space-y-3">
                <label className="block text-sm">
                  Day
                  <select
                    className="mt-1 h-10 w-full rounded-sm border border-border bg-surface px-3 text-sm"
                    value={current.scheduling.weekday}
                    onChange={(e) => {
                      if (current.scheduling.type !== "weekly") return;
                      patch({
                        scheduling: {
                          type: "weekly",
                          weekday: Math.min(6, Math.max(0, Number(e.target.value) || 0)),
                          hour: current.scheduling.hour,
                        },
                      });
                    }}
                  >
                    {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day, index) => (
                      <option key={day} value={index}>
                        {day}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">
                  Hour (0–23)
                  <Input
                    className="mt-1"
                    type="number"
                    value={current.scheduling.hour}
                    onChange={(e) => {
                      if (current.scheduling.type !== "weekly") return;
                      patch({
                        scheduling: {
                          type: "weekly",
                          weekday: current.scheduling.weekday,
                          hour: Math.min(23, Math.max(0, Math.floor(Number(e.target.value)) || 0)),
                        },
                      });
                    }}
                  />
                </label>
              </div>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSchedOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {versionsOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-lg bg-surface p-5 shadow-[var(--shadow-lift)]">
            <h2 className="font-display text-lg font-semibold">Version history</h2>
            <p className="mt-1 text-sm text-muted">Snapshots of this scenario’s canvas.</p>
            <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
              {(current.versions ?? []).length === 0 ? (
                <p className="text-sm text-muted">No versions yet.</p>
              ) : (
                (current.versions ?? []).map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-2 rounded-sm border border-border px-3 py-2">
                    <div>
                      <p className="text-sm font-medium">{v.label}</p>
                      <p className="text-[11px] text-subtle">{new Date(v.at).toLocaleString()}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        record();
                        restoreVersion(id, v.id);
                        setVersionsOpen(false);
                        toast.success("Version restored");
                      }}
                    >
                      Restore
                    </Button>
                  </div>
                ))
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setVersionsOpen(false)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  pushVersion(id, "Manual save");
                  toast.success("Version saved");
                }}
              >
                Save version
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
