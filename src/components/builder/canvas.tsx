import { useEffect, useRef, useState, type PointerEvent } from "react";
import { ModuleNodeView, MODULE_SIZE } from "@/components/builder/module-node";
import { numberModules } from "@/lib/make/engine";
import type { CanvasNote, ModuleNode, RouteEdge, Scenario, StepLog } from "@/lib/make/types";

function edgePath(from: ModuleNode, to: ModuleNode, kind?: RouteEdge["kind"]) {
  const x1 = from.x + MODULE_SIZE;
  const y1 = from.y + (kind === "error" ? MODULE_SIZE : MODULE_SIZE / 2);
  const x2 = to.x;
  const y2 = to.y + MODULE_SIZE / 2;
  const c = Math.max(60, Math.abs(x2 - x1) * 0.45);
  const drop = kind === "error" ? 40 : 0;
  return `M ${x1} ${y1} C ${x1 + c} ${y1 + drop}, ${x2 - c} ${y2}, ${x2} ${y2}`;
}

export function ScenarioCanvas({
  scenario,
  selectedId,
  selectedEdgeId,
  statuses,
  onSelect,
  onSelectEdge,
  onMove,
  onMoveStart,
  onAddFrom,
  onBlankAdd,
  onDeleteEdge,
  onRetarget,
  onNoteChange,
  onNoteMove,
  onNoteDelete,
}: {
  scenario: Scenario;
  selectedId: string | null;
  selectedEdgeId: string | null;
  statuses: Record<string, StepLog["status"]>;
  onSelect: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  onMoveStart: () => void;
  onAddFrom: (fromId: string | null, x: number, y: number) => void;
  onBlankAdd: () => void;
  onDeleteEdge: (id: string) => void;
  onRetarget: (edgeId: string, toId: string) => void;
  onNoteChange: (id: string, text: string) => void;
  onNoteMove: (id: string, x: number, y: number) => void;
  onNoteDelete: (id: string) => void;
}) {
  const [view, setView] = useState({ x: 40, y: 40, k: 1 });
  const viewRef = useRef(view);
  const rootRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const wheelCommit = useRef(0);
  const live = useRef<Record<string, { x: number; y: number }>>({});
  const raf = useRef(0);
  const [, bump] = useState(0);
  const drag = useRef<{
    kind: "pan" | "node" | "note";
    id?: string;
    sx: number;
    sy: number;
    ox: number;
    oy: number;
    started?: boolean;
  } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; k: number; x: number; y: number; mx: number; my: number } | null>(null);
  const nums = numberModules(scenario);

  function withLive<T extends { id: string; x: number; y: number }>(item: T): T {
    const p = live.current[item.id];
    return p ? { ...item, x: p.x, y: p.y } : item;
  }

  const modules = scenario.modules.map(withLive);
  const notes = (scenario.notes ?? []).map(withLive);
  const byId = new Map(modules.map((module) => [module.id, module]));

  function paintView(next: { x: number; y: number; k: number }, commit = false) {
    viewRef.current = next;
    const layer = layerRef.current;
    if (layer) layer.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.k})`;
    if (commit) setView(next);
  }

  function paintLive() {
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      bump((n) => n + 1);
    });
  }

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const v = viewRef.current;
      const next = Math.min(1.8, Math.max(0.4, v.k * (e.deltaY > 0 ? 0.92 : 1.08)));
      const wx = (px - v.x) / v.k;
      const wy = (py - v.y) / v.k;
      paintView({ k: next, x: px - wx * next, y: py - wy * next });
      window.clearTimeout(wheelCommit.current);
      wheelCommit.current = window.setTimeout(() => setView(viewRef.current), 120);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(wheelCommit.current);
    };
  }, []);

  function zoomBy(factor: number) {
    const el = rootRef.current;
    const rect = el?.getBoundingClientRect();
    const px = rect ? rect.width / 2 : 0;
    const py = rect ? rect.height / 2 : 0;
    const v = viewRef.current;
    const next = Math.min(1.8, Math.max(0.35, v.k * factor));
    const wx = (px - v.x) / v.k;
    const wy = (py - v.y) / v.k;
    paintView({ k: next, x: px - wx * next, y: py - wy * next }, true);
  }

  function onCanvasPointerDown(e: PointerEvent<HTMLDivElement>) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const v = viewRef.current;
      drag.current = null;
      pinch.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        k: v.k,
        x: v.x,
        y: v.y,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
      };
      return;
    }
    if ((e.target as HTMLElement).closest("button, textarea, input, path, text")) return;
    const v = viewRef.current;
    drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, ox: v.x, oy: v.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pointers.current.size >= 2 && pinch.current && rootRef.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const rect = rootRef.current.getBoundingClientRect();
      const p = pinch.current;
      const next = Math.min(1.8, Math.max(0.35, p.k * (dist / p.dist)));
      const mx = (a.x + b.x) / 2 - rect.left;
      const my = (a.y + b.y) / 2 - rect.top;
      const ox = p.mx - rect.left;
      const oy = p.my - rect.top;
      const wx = (ox - p.x) / p.k;
      const wy = (oy - p.y) / p.k;
      paintView({ k: next, x: mx - wx * next, y: my - wy * next });
      return;
    }
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") {
      paintView({ ...viewRef.current, x: d.ox + (e.clientX - d.sx), y: d.oy + (e.clientY - d.sy) });
    } else if (d.id && (d.kind === "node" || d.kind === "note")) {
      if (!d.started) {
        d.started = true;
        onMoveStart();
      }
      const k = viewRef.current.k;
      live.current[d.id] = {
        x: Math.round(d.ox + (e.clientX - d.sx) / k),
        y: Math.round(d.oy + (e.clientY - d.sy) / k),
      };
      paintLive();
    }
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    const d = drag.current;
    drag.current = null;
    const current = viewRef.current;
    setView((v) => (v.x === current.x && v.y === current.y && v.k === current.k ? v : current));
    if (!d?.id || !d.started) return;
    const p = live.current[d.id];
    if (!p) return;
    if (d.kind === "node") onMove(d.id, p.x, p.y);
    else if (d.kind === "note") onNoteMove(d.id, p.x, p.y);
    delete live.current[d.id];
    paintLive();
  }

  return (
    <div
      ref={rootRef}
      className="canvas-dots relative h-full min-h-0 w-full overflow-hidden"
      style={{ touchAction: "none", contain: "strict" }}
      onPointerDown={onCanvasPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={() => {
        onSelect(null);
        onSelectEdge(null);
      }}
    >
      <div
        ref={layerRef}
        className="absolute left-0 top-0 origin-top-left will-change-transform"
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
      >
        <svg className="absolute overflow-visible" width={1800} height={1200}>
          {scenario.edges.map((edge) => {
            const from = byId.get(edge.from);
            const to = byId.get(edge.to);
            if (!from || !to) return null;
            const d = edgePath(from, to, edge.kind);
            const selected = selectedEdgeId === edge.id;
            const error = edge.kind === "error";
            const fallback = edge.kind === "fallback";
            const active = statuses[edge.from] === "success" && statuses[edge.to] !== "skipped";
            const stroke = error
              ? "var(--color-danger)"
              : fallback
                ? "var(--color-warning)"
                : selected || active
                  ? "var(--color-primary)"
                  : "color-mix(in oklab, var(--color-fg) 28%, transparent)";
            const midX = (from.x + to.x) / 2 + 36;
            const midY = (from.y + to.y) / 2 + 20;
            return (
              <g key={edge.id}>
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="14"
                  className="cursor-pointer"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onSelectEdge(edge.id);
                    onSelect(null);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={selected ? 3 : 2}
                  strokeDasharray={error ? "2 6" : "6 7"}
                  className="cursor-pointer"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onSelectEdge(edge.id);
                    onSelect(null);
                  }}
                />
                {edge.label || fallback || error ? (
                  <text
                    x={midX}
                    y={midY}
                    fontSize="11"
                    fill={error ? "var(--color-danger)" : "var(--color-muted)"}
                    className="pointer-events-none"
                  >
                    {edge.label || (error ? "error" : fallback ? "otherwise" : "")}
                  </text>
                ) : null}
                {selected ? (
                  <g
                    className="cursor-pointer"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onDeleteEdge(edge.id);
                    }}
                  >
                    <circle cx={midX + 48} cy={midY - 10} r="9" fill="var(--color-surface)" stroke="var(--color-danger)" />
                    <text x={midX + 48} y={midY - 6} textAnchor="middle" fontSize="11" fill="var(--color-danger)">
                      ×
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
        </svg>
        {notes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            onChange={(text) => onNoteChange(note.id, text)}
            onDelete={() => onNoteDelete(note.id)}
            onPointerDown={(e) => {
              e.stopPropagation();
              drag.current = {
                kind: "note",
                id: note.id,
                sx: e.clientX,
                sy: e.clientY,
                ox: note.x,
                oy: note.y,
              };
            }}
          />
        ))}
        {modules.map((node) => (
          <ModuleNodeView
            key={node.id}
            node={node}
            number={nums[node.id] ?? 0}
            selected={selectedId === node.id}
            status={statuses[node.id]}
            onSelect={() => {
              if (selectedEdgeId) {
                onRetarget(selectedEdgeId, node.id);
                return;
              }
              onSelect(node.id);
            }}
            onAdd={() => onAddFrom(node.id, node.x + 220, node.y)}
            onPointerDown={(e) => {
              e.stopPropagation();
              drag.current = {
                kind: "node",
                id: node.id,
                sx: e.clientX,
                sy: e.clientY,
                ox: node.x,
                oy: node.y,
              };
            }}
          />
        ))}
      </div>
      {scenario.modules.length === 0 ? (
        <div className="absolute inset-0 flex items-center justify-center pb-20">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBlankAdd();
            }}
            className="rounded-lg border border-dashed border-border-strong bg-surface px-6 py-5 text-sm text-muted shadow-[var(--shadow-soft)]"
          >
            Add the first module
          </button>
        </div>
      ) : null}
      {selectedEdgeId ? (
        <div className="absolute left-3 top-3 z-10 max-w-[70%] rounded-md border border-border bg-surface px-3 py-2 text-xs text-muted shadow-[var(--shadow-soft)]">
          Route selected. Tap a module to reconnect.
        </div>
      ) : null}
      <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-1 lg:bottom-4 lg:right-4">
        <button
          type="button"
          className="size-11 rounded-md border border-border bg-surface text-lg font-medium shadow-[var(--shadow-soft)]"
          aria-label="Zoom in"
          onClick={(e) => {
            e.stopPropagation();
            zoomBy(1.15);
          }}
        >
          +
        </button>
        <button
          type="button"
          className="size-11 rounded-md border border-border bg-surface text-lg font-medium shadow-[var(--shadow-soft)]"
          aria-label="Zoom out"
          onClick={(e) => {
            e.stopPropagation();
            zoomBy(0.87);
          }}
        >
          −
        </button>
      </div>
    </div>
  );
}

function NoteCard({
  note,
  onChange,
  onDelete,
  onPointerDown,
}: {
  note: CanvasNote;
  onChange: (text: string) => void;
  onDelete: () => void;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      className="absolute w-[160px] rounded-sm border border-warning/40 bg-warning/15 p-2 shadow-sm"
      style={{ left: note.x, top: note.y }}
      onPointerDown={onPointerDown}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        className="absolute right-1 top-1 text-[11px] text-muted hover:text-danger"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        aria-label="Delete note"
      >
        ×
      </button>
      <textarea
        className="mt-3 h-20 w-full resize-none bg-transparent text-xs outline-none"
        value={note.text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Note"
      />
    </div>
  );
}
