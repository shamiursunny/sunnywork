import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Copy, Download, FolderPlus, Link2, MoreHorizontal, Plus, Search, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { serializeScenario } from "@/lib/make/scenario-transfer";
import { useMakeStore } from "@/lib/make/store";
import { formatRelative } from "@/lib/utils";

export const Route = createFileRoute("/org/")({ component: ScenariosPage });

function ScenariosPage() {
  const scenarios = useMakeStore((s) => s.scenarios);
  const folders = useMakeStore((s) => s.folders);
  const createScenario = useMakeStore((s) => s.createScenario);
  const updateScenario = useMakeStore((s) => s.updateScenario);
  const deleteScenario = useMakeStore((s) => s.deleteScenario);
  const duplicateScenario = useMakeStore((s) => s.duplicateScenario);
  const importScenario = useMakeStore((s) => s.importScenario);
  const addFolder = useMakeStore((s) => s.addFolder);
const renameFolder = useMakeStore((s) => s.renameFolder);
const deleteFolder = useMakeStore((s) => s.deleteFolder);
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("fld_all");
  const [tag, setTag] = useState("");
  const [menu, setMenu] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const tags = useMemo(
    () => Array.from(new Set(scenarios.flatMap((s) => s.tags ?? []))).sort(),
    [scenarios],
  );

  const list = useMemo(() => {
    return scenarios.filter((s) => {
      const inFolder = folder === "fld_all" || s.folderId === folder;
      const match =
        !q ||
        s.name.toLowerCase().includes(q.toLowerCase()) ||
        s.description.toLowerCase().includes(q.toLowerCase()) ||
        (s.tags ?? []).some((t) => t.toLowerCase().includes(q.toLowerCase()));
      const matchTag = !tag || (s.tags ?? []).includes(tag);
      return inFolder && match && matchTag;
    });
  }, [scenarios, folder, q, tag]);

  return (
    <div className="flex-1 p-4 md:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Scenarios</h1>
          <p className="mt-1 text-sm text-muted">Build, schedule, and run visual automations.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-sm border border-border px-3 text-sm font-medium">
            <Upload className="size-4" />
            Import
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                void file.text().then((raw) => {
                  try {
                    const scn = importScenario(raw);
                    toast.success(`Imported ${scn.name}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Import failed");
                  }
                });
              }}
            />
          </label>
          <Button
            onClick={() => {
              const scn = createScenario();
              if (!scn) {
                toast.error("This plan's scenario limit is reached.");
                return;
              }
              void navigate({ to: "/org/scenarios/$id", params: { id: scn.id } });
            }}
          >
            <Plus className="size-4" />
            Create a new scenario
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search scenarios" />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {folders.map((f) => {
            const isCustom = f.id !== "fld_all";
            return (
              <>
            <button
              key={f.id}
              type="button"
              onClick={() => setFolder(f.id)}
              className={`h-11 shrink-0 rounded-full px-3 text-xs font-medium ${
                folder === f.id ? "bg-ink text-primary-fg" : "bg-sunken text-muted"
              }`}
            >
              {f.name}
            </button>
            {isCustom ? (
              <>
                <button type="button" className="inline-flex size-6 items-center justify-center rounded-full border border-border bg-surface text-subtle hover:text-fg" onClick={() => { const name = window.prompt("New folder name", f.name); const trimmed = name && name.trim(); if (!trimmed) return; if (folders.some((x) => x.id !== f.id && x.name === trimmed)) { toast.error("Folder name already exists"); return; } renameFolder(f.id, trimmed); }}>✎</button>
                <button type="button" className="inline-flex size-6 items-center justify-center rounded-full border border-border bg-surface text-subtle hover:text-danger" onClick={() => { if (!window.confirm("Delete folder " + f.name + "? Scenarios will move to All.")) return; deleteFolder(f.id); if (folder === f.id) setFolder("fld_all"); }}>✕</button>
              </>
            ) : null}
          </>
        );
      })}
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1 rounded-full bg-sunken px-3 text-xs font-medium text-muted"
            onClick={() => {
              const name = window.prompt("Folder name");
              if (name?.trim()) addFolder(name.trim());
            }}
          >
            <FolderPlus className="size-3.5" />
            New folder
          </button>
        </div>
      </div>
      {tags.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTag("")}
            className={`h-8 rounded-full px-3 text-[11px] font-medium ${tag === "" ? "bg-ink text-primary-fg" : "bg-sunken text-muted"}`}
          >
            All tags
          </button>
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(t)}
              className={`h-8 rounded-full px-3 text-[11px] font-medium ${tag === t ? "bg-ink text-primary-fg" : "bg-sunken text-muted"}`}
            >
              {t}
            </button>
          ))}
        </div>
      ) : null}
      {picked.length ? (
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              for (const id of picked) updateScenario(id, { status: "on" });
              toast.success(`Turned on ${picked.length}`);
            }}
          >
            Turn on ({picked.length})
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              for (const id of picked) updateScenario(id, { status: "off" });
              toast.success(`Turned off ${picked.length}`);
            }}
          >
            Turn off ({picked.length})
          </Button>
        </div>
      ) : null}

      <div className="mt-6 overflow-visible rounded-lg border border-border bg-surface">
        <div className="hidden grid-cols-12 gap-2 border-b border-border px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-subtle md:grid">
          <div className="col-span-5">Scenario</div>
          <div className="col-span-2">Status</div>
          <div className="col-span-2">Apps</div>
          <div className="col-span-2">Last run</div>
          <div className="col-span-1" />
        </div>
        {list.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-muted">
            {q || tag ? "No scenarios match this search." : "No scenarios in this folder."}
          </p>
        ) : (
          list.map((s) => {
            const apps = Array.from(new Set(s.modules.map((m) => m.appId))).slice(0, 5);
            return (
              <div
                key={s.id}
                className="relative grid grid-cols-1 items-center gap-3 border-b border-border px-4 py-3 last:border-0 md:grid-cols-12"
              >
                <Link
                  to="/org/scenarios/$id"
                  params={{ id: s.id }}
                  className="col-span-5 min-w-0"
                >
                  <p className="truncate font-medium">{s.name}</p>
                  <p className="truncate text-xs text-subtle">{s.description || "No description"}</p>
                  {(s.tags ?? []).length ? (
                    <p className="mt-1 truncate text-[11px] text-muted">{(s.tags ?? []).join(" · ")}</p>
                  ) : null}
                </Link>
                <div className="col-span-2 flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={s.status === "on"}
                    onClick={() => updateScenario(s.id, { status: s.status === "on" ? "off" : "on" })}
                    className={`relative h-6 w-10 rounded-full ${s.status === "on" ? "bg-success" : "bg-border-strong"}`}
                  >
                    <span
                      className={`absolute top-0.5 size-5 rounded-full bg-surface transition-transform ${
                        s.status === "on" ? "translate-x-4" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                  <Badge tone={s.status === "on" ? "success" : "neutral"}>{s.status === "on" ? "On" : "Off"}</Badge>
                </div>
                <div className="col-span-2 flex -space-x-1.5">
                  {apps.map((id) => (
                    <AppIcon key={id} appId={id} size={24} className="ring-2 ring-surface" />
                  ))}
                </div>
                <div className="col-span-2 text-xs text-muted">
                  {s.lastRunAt ? formatRelative(s.lastRunAt) : "Never"}
                </div>
                <div className="col-span-1 flex justify-end gap-1">
                  <input
                    type="checkbox"
                    aria-label={`Select ${s.name}`}
                    checked={picked.includes(s.id)}
                    onChange={() =>
                      setPicked((cur) => (cur.includes(s.id) ? cur.filter((x) => x !== s.id) : [...cur, s.id]))
                    }
                  />
                  <button
                    type="button"
                    className="inline-flex size-9 items-center justify-center rounded-sm hover:bg-sunken"
                    onClick={() => setMenu(menu === s.id ? null : s.id)}
                    aria-label="Scenario actions"
                  >
                    <MoreHorizontal className="size-4" />
                  </button>
                  {menu === s.id ? (
                    <div className="absolute right-4 bottom-full z-50 mb-1.5 w-44 rounded-md border border-border bg-surface py-1 shadow-[var(--shadow-lift)] max-h-[70vh] overflow-y-auto">
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-sunken"
                        onClick={() => {
                          const copy = duplicateScenario(s.id);
                          setMenu(null);
                          if (copy) toast.success("Scenario duplicated");
                          else toast.error("This plan's scenario limit is reached.");
                        }}
                      >
                        <Copy className="size-3.5" /> Duplicate
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-sunken"
                        onClick={() => {
                          const blob = new Blob([serializeScenario(s)], { type: "application/json" });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          a.download = `${s.name.replace(/[^\w.-]+/g, "_")}.scenario.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          setMenu(null);
                          toast.success("Scenario file downloaded");
                        }}
                      >
                        <Download className="size-3.5" /> Export JSON
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-sunken"
                        onClick={() => {
                          const link = `${window.location.origin}/org/scenarios/${s.id}`;
                          void navigator.clipboard.writeText(link);
                          setMenu(null);
                          toast.message("Link copied. It only opens this scenario in this browser. Use Export to move it.");
                        }}
                      >
                        <Link2 className="size-3.5" /> Copy link
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-sunken"
                        onClick={() => {
                          const next = window.prompt("Tags, comma separated", (s.tags ?? []).join(", "));
                          setMenu(null);
                          if (next == null) return;
                          updateScenario(s.id, {
                            tags: next
                              .split(",")
                              .map((t) => t.trim())
                              .filter(Boolean),
                          });
                          toast.success("Tags saved");
                        }}
                      >
                        Tags
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-danger hover:bg-sunken"
                        onClick={() => {
                          if (!window.confirm(`Delete “${s.name}”? This cannot be undone.`)) return;
                          deleteScenario(s.id);
                          setMenu(null);
                          toast.success("Scenario deleted");
                        }}
                      >
                        <Trash2 className="size-3.5" /> Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
