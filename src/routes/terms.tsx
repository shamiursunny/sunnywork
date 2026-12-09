import { createFileRoute } from "@tanstack/react-router";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

export const Route = createFileRoute("/terms")({ component: Terms });

function Terms() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Terms</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">Terms of use</h1>
        <p className="mt-4 text-sm text-muted">Last updated 21 November 2026.</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted">
          <p>
            SUNNYWORK is the proprietary software of Shamiur Rashid Sunny (https://shamiur.com). All rights are reserved.
            By creating an account or running a scenario you agree to these terms. SUNNYWORK is a visual workspace for
            automations and agents. It is provided as available. A run can fail if a connected service, a page, or a
            plan limit refuses it.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">Your account</h2>
          <p>
            You are responsible for the sign-in you use and for the scenarios you turn on. Do not use the product to
            break into accounts, bypass a captcha, or send traffic you do not have permission to send.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">Plans</h2>
          <p>
            The Free plan includes 1,000 operations and 10 scenarios in a month. Pro includes 100,000 operations and 500
            scenarios. A suspended account cannot start runs until billing is restored. When checkout is on, Paddle is
            the seller of record for the charge.
          </p>
          <h2 className="font-display text-lg font-semibold text-fg">Your content</h2>
          <p>
            You keep the scenarios and data you put in the workspace. You grant SUNNYWORK permission to store and run
            them so the product can work. You can download a copy or erase the saved workspace from Settings.
          </p>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
