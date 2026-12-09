import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";
import { PaddleCheckoutButton } from "@/components/billing/paddle-checkout";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pricing")({ component: Pricing });

const PLANS = [
  {
    name: "Free",
    price: "$0",
    blurb: "Build and run scenarios in this workspace.",
    items: ["10 scenarios", "Visual builder", "1,000 operations / month", "Webhooks & data stores", "Maia"],
    cta: "Get started",
    featured: false,
  },
  {
    name: "Pro",
    price: "$29",
    blurb: "Priority execution and custom variables.",
    items: ["Everything in Free", "Priority scenario execution", "Custom variables", "AI agents", "Advanced flow control"],
    cta: "Start Pro",
    featured: true,
  },
  {
    name: "Enterprise",
    price: "Talk to us",
    blurb: "SSO, dedicated capacity, and governance.",
    items: ["Everything in Pro", "SSO & SCIM", "Audit log", "On-prem agents", "Dedicated success"],
    cta: "Contact sales",
    featured: false,
  },
];

function Pricing() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="font-display text-4xl font-semibold tracking-tight">Pricing</h1>
        <p className="mt-3 max-w-xl text-muted">
          Operations are consumed each time a module runs. The Free plan includes 1,000 operations a month and 10 scenarios.
        </p>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {PLANS.map((p) => (
            <article
              key={p.name}
              className={`flex flex-col rounded-lg border p-6 ${
                p.featured ? "border-primary bg-surface shadow-[var(--shadow-lift)]" : "border-border bg-surface"
              }`}
            >
              <h2 className="font-display text-lg font-semibold">{p.name}</h2>
              <p className="mt-3 font-display text-3xl font-semibold tracking-tight">{p.price}</p>
              <p className="mt-2 text-sm text-muted">{p.blurb}</p>
              <ul className="mt-6 flex-1 space-y-2">
                {p.items.map((i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <Check className="mt-0.5 size-4 text-primary" />
                    {i}
                  </li>
                ))}
              </ul>
              {p.name === "Pro" ? (
                <div className="mt-8">
                  <PaddleCheckoutButton label={p.cta} variant={p.featured ? "default" : "secondary"} />
                </div>
              ) : (
                <Button className="mt-8" variant={p.featured ? "default" : "secondary"} asChild>
                  <Link to="/org">{p.cta}</Link>
                </Button>
              )}
            </article>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
