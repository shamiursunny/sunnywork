import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingFooter } from "@/components/marketing/footer";
import { HeroCanvas } from "@/components/marketing/hero-canvas";
import { MarketingNav } from "@/components/marketing/nav";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/product")({ component: Product });

function Product() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-6xl px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Product</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
          A visual-first platform for agents and automations
        </h1>
        <p className="mt-4 max-w-2xl text-muted">
          SUNNYWORK is the canvas where apps talk. Modules are circles. Routes are dotted lines. Filters, routers, and AI
          sit on the same map.
        </p>
        <div className="mt-10">
          <HeroCanvas />
        </div>
        <div className="mt-16 grid gap-10 md:grid-cols-2">
          {[
            {
              t: "Scenario editor",
              d: "Pan, zoom, drag modules, map fields with {{1.email}} tokens, and run once to watch bundles travel the routes.",
            },
            {
              t: "Maia",
              d: "Describe the job. Maia builds it from this platform’s modules and runs it. There is no approval step.",
            },
            {
              t: "Connections & webhooks",
              d: "Link Slack, Gmail, Sheets, HubSpot and more. Fire a webhook payload from the workspace and watch history.",
            },
            {
              t: "Data stores & agents",
              d: "Keep records without a spreadsheet. Give agents a system prompt, a model, and the tools they need.",
            },
          ].map((x) => (
            <article key={x.t}>
              <h2 className="font-display text-xl font-semibold">{x.t}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{x.d}</p>
            </article>
          ))}
        </div>
        <div className="mt-12">
          <Button size="lg" asChild>
            <Link to="/org">Open the workspace</Link>
          </Button>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
