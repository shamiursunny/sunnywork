import { uid } from "./ids";
import type { CanvasNote, ModuleNode, RouteEdge, Scenario } from "./types";

const COL_W = 220;
const ROW_H = 150;
const ORIGIN_X = 80;
const ORIGIN_Y = 90;

export function autoAlign(scenario: Scenario): ModuleNode[] {
  const incoming = new Set(scenario.edges.map((e) => e.to));
  const roots = scenario.modules.filter((m) => !incoming.has(m.id));
  const depth = new Map<string, number>();
  const queue = roots.map((m) => m.id);
  for (const r of roots) depth.set(r.id, 0);
  while (queue.length) {
    const id = queue.shift()!;
    const d = depth.get(id) ?? 0;
    for (const e of scenario.edges.filter((x) => x.from === id)) {
      const next = (depth.get(e.to) ?? -1) < d + 1;
      if (next) {
        depth.set(e.to, d + 1);
        queue.push(e.to);
      }
    }
  }
  const cols = new Map<number, ModuleNode[]>();
  for (const m of scenario.modules) {
    const d = depth.get(m.id) ?? 0;
    const list = cols.get(d) ?? [];
    list.push(m);
    cols.set(d, list);
  }
  const out: ModuleNode[] = [];
  for (const [d, list] of cols) {
    list.forEach((m, i) => {
      out.push({ ...m, x: ORIGIN_X + d * COL_W, y: ORIGIN_Y + i * ROW_H });
    });
  }
  const seen = new Set(out.map((m) => m.id));
  for (const m of scenario.modules) if (!seen.has(m.id)) out.push(m);
  return out;
}

export function cloneModule(node: ModuleNode): ModuleNode {
  return {
    ...node,
    id: uid("m"),
    x: node.x + 40,
    y: node.y + 40,
    params: { ...node.params },
  };
}

export function snapshotNotes(notes: CanvasNote[] | undefined): CanvasNote[] {
  return (notes ?? []).map((n) => ({ ...n }));
}

export function snapshotEdges(edges: RouteEdge[]): RouteEdge[] {
  return edges.map((e) => ({
    ...e,
    filter: e.filter ? { ...e.filter } : undefined,
    filters: e.filters ? { combinator: e.filters.combinator, rules: e.filters.rules.map((r) => ({ ...r })) } : undefined,
  }));
}

export function snapshotModules(modules: ModuleNode[]): ModuleNode[] {
  return modules.map((m) => ({ ...m, params: { ...m.params } }));
}
