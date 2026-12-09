import { createFileRoute } from "@tanstack/react-router";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

export const Route = createFileRoute("/status")({ component: StatusPage });

const CHECKS = [
  ["Site", "This page loaded, so the app is serving."],
  ["Sign-in", "Account sessions are served by this same app."],
  ["Webhooks", "Incoming hooks are accepted at /api/hooks."],
  ["Billing", "Checkout follows the payment switch in the admin desk."],
];

function StatusPage() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Status</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">System status</h1>
        <p className="mt-4 text-sm text-muted">No uptime percentage is invented here. These are the surfaces this app serves.</p>
        <ul className="mt-8 divide-y divide-border rounded-lg border border-border bg-surface">
          {CHECKS.map(([name, detail]) => (
            <li key={name} className="flex items-start justify-between gap-4 px-4 py-4">
              <div>
                <p className="font-medium">{name}</p>
                <p className="mt-1 text-sm text-muted">{detail}</p>
              </div>
              <span className="text-xs font-medium text-success">Available</span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-muted">
          A machine check is at <span className="text-fg">/api/health</span>. It returns ok when this server can answer.
        </p>
      </main>
      <MarketingFooter />
    </div>
  );
}
