import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

export const Route = createFileRoute("/security")({ component: Security });

function Security() {
  return (
    <div className="min-h-dvh bg-bg">
      <MarketingNav />
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Security</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">How the workspace is protected</h1>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-muted">
          <p>
            Sign-in uses a session cookie. Production traffic is served over HTTPS and, once it is, the browser is told
            to keep using HTTPS. Pages you are signed into are not stored on the public cache. Responses send nosniff,
            a strict referrer policy, a content security policy, and they refuse to be framed by another site. Sign-in
            posts, billing events, and incoming webhooks are rate limited per address. HTTP calls, the browser, Maia, and cloud deploys require a signed-in account and are limited per account. A request over 1 MB is refused. Sign-in requests over 100 KB are refused.
            Paths that try to leave the site are refused. An outbound request is checked again after DNS, so it cannot
            be redirected onto a private or metadata address. Scripted calls from another site cannot use your session.
            Passwords must be 8 to 128 characters.
          </p>
          <p>
            Connection secrets and agent API keys are kept in this browser. The saved workspace copy strips them before
            it is written. Paddle webhooks are accepted only when the signature matches the secret configured by an
            admin.
          </p>
          <p>
            The admin desk is limited to the configured admin email. There is no SOC 2 report for this product. Report
            a security issue to shamiur.sunny@gmail.com or use /.well-known/security.txt. The privacy terms are on the{" "}
            <Link to="/privacy" className="text-primary hover:underline">
              privacy page
            </Link>
            .
          </p>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
