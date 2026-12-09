import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppIcon } from "@/components/app-icon";
import { Button } from "@/components/ui/button";
import { useMakeStore } from "@/lib/make/store";
import { TEMPLATES } from "@/lib/make/templates";

export const Route = createFileRoute("/org/templates")({ component: OrgTemplates });

function OrgTemplates() {
  const fromTemplate = useMakeStore((s) => s.fromTemplate);
  const navigate = useNavigate();
  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Templates</h1>
      <p className="mt-1 text-sm text-muted">Install a scenario into this workspace.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {TEMPLATES.map((t) => (
          <article key={t.id} className="rounded-lg border border-border bg-surface p-5">
            <p className="text-xs uppercase tracking-wider text-subtle">{t.category}</p>
            <h2 className="mt-1 font-medium">{t.name}</h2>
            <p className="mt-2 text-sm text-muted">{t.description}</p>
            <div className="mt-3 flex gap-1.5">
              {t.apps.map((id) => (
                <AppIcon key={id} appId={id} size={24} />
              ))}
            </div>
            <Button
              className="mt-4"
              size="sm"
              onClick={() => {
                const scn = fromTemplate(t.id);
                if (scn) void navigate({ to: "/org/scenarios/$id", params: { id: scn.id } });
              }}
            >
              Use template
            </Button>
          </article>
        ))}
      </div>
    </div>
  );
}
