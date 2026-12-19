import { createFileRoute } from "@tanstack/react-router";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

export const Route = createFileRoute("/privacy")({ component: Privacy });

function Privacy() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Privacy</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">Privacy policy</h1>
        <p className="mt-4 text-sm text-muted">Last updated 21 November 2026.</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted">
          <p>
            SUNNYWORK stores the account and workspace data needed to run the automations you build. The contact for
            privacy requests is shamiur.sunny@gmail.com.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">What is stored</h2>
          <p>
            Your name, email, and session are stored when you create an account. Scenarios, connections, webhooks, data
            stores, agents, run history, and billing status are stored so the workspace can be opened on another visit.
            Connection secrets and agent API keys stay in this browser. They are removed before a workspace copy is
            saved on the server.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">Privacy requests</h2>
          <p>Signed-in users can submit and track a privacy request from Profile &amp; settings. Requests are reviewed manually. Submitting a request does not itself complete an export, correction, restriction, objection or deletion. The response depends on the applicable law, identity verification, available records and any lawful retention exceptions. You can also contact shamiur.sunny@gmail.com.</p>
          <h2 className="font-display text-lg font-semibold text-fg">Payments</h2>
          <p>
            If card checkout is turned on, Paddle processes the payment. SUNNYWORK stores the plan, payment status, and
            invoices. Card numbers are not stored here.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">What you send out</h2>
          <p>
            A scenario can call a site, an API, or an AI provider you configure. Those services receive only the data
            that scenario sends. Browser modules open the public page you name. Do not point them at a page you are not
            allowed to use.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">Your choices</h2>
          <p>
            Settings can download a copy of the workspace or erase the saved copy for the signed-in account. Erasing
            does not delete invoices already recorded for billing. Email shamiur.sunny@gmail.com to ask about the
            account itself.
          </p>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
