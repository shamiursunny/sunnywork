import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AppIcon } from "@/components/app-icon";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";
import { Button } from "@/components/ui/button";
import { useMakeStore } from "@/lib/make/store";
import { TEMPLATES } from "@/lib/make/templates";

export const Route = createFileRoute("/templates")({ component: TemplatesPage });

function TemplatesPage() {
  const fromTemplate = useMakeStore((s) => s.fromTemplate);
  const navigate = useNavigate();
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="font-display text-4xl font-semibold tracking-tight">Templates</h1>
        <p className="mt-3 max-w-xl text-muted">
          Start from a proven scenario. One click copies it into your workspace so you can run it immediately.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {TEMPLATES.map((t) => (
            <article key={t.id} className="rounded-lg border border-border bg-surface p-6 shadow-[var(--shadow-soft)]">
              <p className="text-xs font-medium uppercase tracking-wider text-subtle">{t.category}</p>
              <h2 className="mt-2 font-display text-lg font-semibold">{t.name}</h2>
              <p className="mt-2 text-sm text-muted">{t.description}</p>
              <div className="mt-4 flex items-center gap-2">
                {t.apps.map((id) => (
                  <AppIcon key={id} appId={id} size={28} />
                ))}
                <span className="ml-auto text-xs text-subtle">{t.uses.toLocaleString()} uses</span>
              </div>
              <div className="mt-5">
                <Button
                  onClick={() => {
                    const scn = fromTemplate(t.id);
                    if (scn) void navigate({ to: "/org/scenarios/$id", params: { id: scn.id } });
                  }}
                >
                  Use template
                </Button>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-10 text-sm text-muted">
          Prefer a blank canvas?{" "}
          <Link to="/org" className="text-primary hover:underline">
            Open the workspace
          </Link>
        </p>
      </main>
      <MarketingFooter />
    </div>
  );
}
