import { createFileRoute, Link } from "@tanstack/react-router";
import { AppIcon } from "@/components/app-icon";
import { useMakeStore } from "@/lib/make/store";

export const Route = createFileRoute("/org/grid")({ component: GridPage });

function GridPage() {
  const scenarios = useMakeStore((s) => s.scenarios);
  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">SUNNYWORK Grid</h1>
      <p className="mt-1 text-sm text-muted">Every app, action, and data flow in this workspace.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {scenarios.map((s) => {
          const apps = Array.from(new Set(s.modules.map((m) => m.appId)));
          return (
            <Link
              key={s.id}
              to="/org/scenarios/$id"
              params={{ id: s.id }}
              className="rounded-lg border border-border bg-surface p-5 shadow-[var(--shadow-soft)]"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-medium">{s.name}</h2>
                <span className={`text-xs ${s.status === "on" ? "text-success" : "text-subtle"}`}>{s.status}</span>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {apps.map((id, i) => (
                  <span key={id} className="flex items-center gap-2">
                    <AppIcon appId={id} size={28} />
                    {i < apps.length - 1 ? <span className="text-subtle">→</span> : null}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs text-subtle">{s.modules.length} modules · {s.operations} ops</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
