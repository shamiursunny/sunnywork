import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";
import { Input } from "@/components/ui/input";
import { APPS, CATEGORY_LABEL, searchCatalog } from "@/lib/make/catalog";

export const Route = createFileRoute("/apps")({ component: AppsPage });

function AppsPage() {
  const [q, setQ] = useState("");
  const apps = useMemo(() => searchCatalog(q), [q]);
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="font-display text-4xl font-semibold tracking-tight">Apps</h1>
        <p className="mt-3 max-w-xl text-muted">
          {APPS.length} apps in this workspace — each with triggers, actions, and a live executor.
        </p>
        <div className="mt-8 max-w-md">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search apps and modules" />
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {apps.map((a) => (
            <Link
              key={a.id}
              to="/org"
              className="rounded-lg border border-border bg-surface p-5 shadow-[var(--shadow-soft)] transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div className="flex items-center gap-3">
                <AppIcon appId={a.id} size={40} />
                <div>
                  <h2 className="font-medium">{a.name}</h2>
                  <p className="text-xs text-subtle">{CATEGORY_LABEL[a.category]}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-muted">{a.description}</p>
              <p className="mt-3 text-xs text-subtle">
                {a.modules.length} module{a.modules.length === 1 ? "" : "s"}
              </p>
            </Link>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
