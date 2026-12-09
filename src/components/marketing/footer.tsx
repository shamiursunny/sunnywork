import { Link } from "@tanstack/react-router";
import { Logo } from "@/components/logo";

const COLS = [
  {
    title: "Product",
    links: [
      { to: "/product", label: "Visual builder" },
      { to: "/apps", label: "Apps" },
      { to: "/templates", label: "Templates" },
      { to: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: "Platform",
    links: [
      { to: "/org", label: "Scenarios" },
      { to: "/org/agents", label: "AI agents" },
      { to: "/org/connections", label: "Connections" },
      { to: "/org/webhooks", label: "Webhooks" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/security", label: "Security" },
      { to: "/privacy", label: "Privacy" },
      { to: "/terms", label: "Terms" },
      { to: "/status", label: "Status" },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            Visual-first automation. Build agents and scenarios that connect the tools you already use.
          </p>
        </div>
        {COLS.map((col) => (
          <div key={col.title}>
            <p className="text-xs font-semibold uppercase tracking-wider text-subtle">{col.title}</p>
            <ul className="mt-3 space-y-2">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link to={l.to} className="text-sm text-muted hover:text-fg">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>
            © 2026{" "}
            <a href="https://shamiur.com" className="hover:text-fg">
              Shamiur Rashid Sunny
            </a>
            . All rights reserved.
          </p>
          <p>Privacy and terms are linked above. No compliance badge is claimed.</p>
        </div>
      </div>
    </footer>
  );
}
