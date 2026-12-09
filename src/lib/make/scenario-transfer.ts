import { uid } from "./ids.ts";
import type { CanvasNote, ModuleNode, RouteEdge, Scenario, Schedule } from "./types.ts";

export const EXPORT_KIND = "make-clone-scenario";

type ExportBody = {
  kind: typeof EXPORT_KIND;
  version: 1;
  scenario: {
    name: string;
    description: string;
    scheduling: Schedule;
    modules: ModuleNode[];
    edges: RouteEdge[];
    notes: CanvasNote[];
  };
};

export function serializeScenario(s: Scenario): string {
  const body: ExportBody = {
    kind: EXPORT_KIND,
    version: 1,
    scenario: {
      name: s.name,
      description: s.description,
      scheduling: s.scheduling,
      modules: s.modules,
      edges: s.edges,
      notes: s.notes ?? [],
    },
  };
  return JSON.stringify(body);
}

export function scenarioFromExport(raw: string): Omit<Scenario, "id" | "createdAt" | "updatedAt"> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("File is not JSON");
  }
  if (!parsed || typeof parsed !== "object") throw new Error("File is not a scenario export");
  const doc = parsed as Partial<ExportBody>;
  if (doc.kind !== EXPORT_KIND || doc.version !== 1 || !doc.scenario) {
    throw new Error("File is not a scenario export");
  }
  const sc = doc.scenario;
  if (!sc.name || typeof sc.name !== "string") throw new Error("Export is missing a name");
  if (!Array.isArray(sc.modules) || !Array.isArray(sc.edges)) throw new Error("Export is missing modules");

  const idMap = new Map<string, string>();
  const modules = sc.modules.map((m) => {
    const id = uid("m");
    if (m?.id) idMap.set(m.id, id);
    return { ...m, id };
  });
  const edges = sc.edges.map((e) => ({
    ...e,
    id: uid("e"),
    from: idMap.get(e.from) ?? e.from,
    to: idMap.get(e.to) ?? e.to,
  }));
  const notes = (sc.notes ?? []).map((n) => ({ ...n, id: uid("n") }));
  const scheduling = sc.scheduling?.type ? sc.scheduling : ({ type: "on-demand" } as Schedule);

  return {
    name: `${sc.name} (imported)`,
    description: typeof sc.description === "string" ? sc.description : "",
    folderId: "fld_all",
    status: "off",
    scheduling,
    modules,
    edges,
    notes,
    versions: [],
    lastRunAt: undefined,
    operations: 0,
  };
}
