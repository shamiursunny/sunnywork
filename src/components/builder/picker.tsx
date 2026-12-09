import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { Input } from "@/components/ui/input";
import { APPS, CATEGORY_LABEL, getModule, searchCatalog } from "@/lib/make/catalog";
import { numberModules } from "@/lib/make/engine";
import type { AppCategory, RouteKind, Scenario } from "@/lib/make/types";

export function ModulePicker({
  onPick,
  onClose,
  onConnect,
  scenario,
  fromId,
  edgeKind,
}: {
  onPick: (appId: string, moduleId: string) => void;
  onClose: () => void;
  onConnect?: (toId: string) => void;
  scenario?: Scenario;
  fromId?: string | null;
  edgeKind?: RouteKind;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<AppCategory | "all">("all");
  const apps = useMemo(() => {
    const list = searchCatalog(q);
    return cat === "all" ? list : list.filter((a) => a.category === cat);
  }, [q, cat]);
  const cats = ["all", ...Array.from(new Set(APPS.map((a) => a.category)))] as const;
  const nums = scenario ? numberModules(scenario) : {};
  const others = (scenario?.modules ?? []).filter((m) => m.id !== fromId);

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">
          {edgeKind === "error" ? "Error handler" : edgeKind === "fallback" ? "Fallback route" : "Add a module"}
        </h2>
        <button type="button" className="size-9 rounded-sm hover:bg-sunken" onClick={onClose} aria-label="Close">
          <X className="mx-auto size-4" />
        </button>
      </div>
      {onConnect && others.length ? (
        <div className="border-b border-border p-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Connect existing</p>
          <div className="flex flex-wrap gap-1">
            {others.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onConnect(m.id)}
                className="inline-flex items-center gap-1 rounded-full bg-sunken px-2 py-1 text-[11px] hover:bg-primary/10"
              >
                <AppIcon appId={m.appId} size={14} />
                {nums[m.id] ? `#${nums[m.id]} ` : ""}
                {getModule(m.appId, m.moduleId)?.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="border-b border-border p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search apps" autoFocus />
        </div>
        <div className="mt-2 flex gap-1 overflow-x-auto pb-1">
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`h-8 shrink-0 rounded-full px-3 text-[11px] font-medium ${
                cat === c ? "bg-ink text-primary-fg" : "bg-sunken text-muted"
              }`}
            >
              {c === "all" ? "All" : CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {apps.map((app) => (
          <div key={app.id} className="mb-3">
            <div className="flex items-center gap-2 px-2 py-1">
              <AppIcon appId={app.id} size={22} />
              <span className="text-xs font-semibold">{app.name}</span>
            </div>
            {app.modules.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onPick(app.id, m.id)}
                className="flex w-full items-start gap-3 rounded-sm px-2 py-2 text-left hover:bg-sunken"
              >
                <span className="mt-0.5 text-[10px] uppercase tracking-wide text-subtle">{m.kind}</span>
                <span>
                  <span className="block text-sm font-medium">{m.name}</span>
                  <span className="block text-xs text-muted">{m.description}</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-subtle">
                    Sample fields: {Object.keys(m.sample).slice(0, 6).join(", ") || "none"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
