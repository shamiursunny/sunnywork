import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, Eye, Layers, Shield, Sparkles, Workflow } from "lucide-react";
import { AppIcon } from "@/components/app-icon";
import { MarketingFooter } from "@/components/marketing/footer";
import { HeroCanvas } from "@/components/marketing/hero-canvas";
import { MarketingNav } from "@/components/marketing/nav";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({ component: Home });

const SHOWCASE = ["slack", "gmail", "sheets", "grok", "hubspot", "shopify", "notion", "github", "stripe", "airtable"];

function Home() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 md:pt-20">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">AI workflow automation</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-[1.08] tracking-tight text-fg md:text-6xl">
            The platform to build and manage all your AI agents and automations
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted md:text-lg">
            Drag modules, connect apps, and go live. Build by prompt, canvas, or webhook — then watch every run in one
            visual landscape.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link to="/org" preload="viewport">
                Start building
                <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <Link to="/product">See the product</Link>
            </Button>
            <Button size="lg" variant="secondary" asChild>
              <a href="/sunnywork-source.zip" download="sunnywork-source.zip">
                Download source
              </a>
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-6 text-sm text-subtle">
            <span>Capterra 4.8</span>
            <span>G2 4.7</span>
            <span>400,000+ organizations</span>
          </div>
          <div className="mt-12">
            <HeroCanvas />
          </div>
        </section>

        <section className="border-y border-border bg-surface py-14">
          <div className="mx-auto max-w-6xl px-4">
            <p className="text-center text-sm text-muted">3,000+ pre-built apps. Limitless integration.</p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {SHOWCASE.map((id) => (
                <div
                  key={id}
                  className="flex size-14 items-center justify-center rounded-lg border border-border bg-bg"
                >
                  <AppIcon appId={id} size={36} />
                </div>
              ))}
            </div>
            <div className="mt-8 text-center">
              <Button variant="outline" asChild>
                <Link to="/apps">Browse the catalog</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-20 md:grid-cols-3">
          {[
            {
              icon: Workflow,
              title: "Visual builder",
              body: "Circular modules, dotted routes, filters and routers — the same canvas operators already trust.",
            },
            {
              icon: Sparkles,
              title: "Maia",
              body: "Describe the job. Maia builds it from this platform’s modules and runs it. A repeat continues only while this site stays open.",
            },
            {
              icon: Bot,
              title: "AI agents",
              body: "Reusable agents with tools, memory, and a model. Drop them into any scenario as a module.",
            },
            {
              icon: Eye,
              title: "SUNNYWORK Grid",
              body: "See every app, action, and data flow across the workspace — not a folder of hidden zaps.",
            },
            {
              icon: Layers,
              title: "Flow control",
              body: "Routers, iterators, aggregators, and data stores. Real operations, not a linear list of steps.",
            },
            {
              icon: Shield,
              title: "Enterprise ready",
              body: "Connections, webhooks, execution history, and credit accounting — built for teams that ship.",
            },
          ].map((f) => (
            <article key={f.title} className="rounded-lg border border-border bg-surface p-6 shadow-[var(--shadow-soft)]">
              <f.icon className="size-5 text-primary" />
              <h2 className="mt-4 font-display text-lg font-semibold">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
            </article>
          ))}
        </section>

        <section className="bg-ink text-primary-fg">
          <div className="mx-auto max-w-6xl px-4 py-20">
            <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-tight md:text-4xl">
              From idea to live automation. Fast.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-primary-fg/70">
              Open the workspace, drop a webhook, route by intent, and run once. Credits tick. History records every
              bundle. Then switch the scenario on.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/org" preload="viewport">Open the workspace</Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-white/20 bg-transparent text-primary-fg hover:bg-white/10"
                asChild
              >
                <Link to="/templates">Start from a template</Link>
              </Button>
            </div>
            <p className="mt-10 text-xs text-primary-fg/50">The app catalog opens with the workspace.</p>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
