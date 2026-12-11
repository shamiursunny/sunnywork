import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  Bot,
  Cloud,
  Database,
  Grid3x3,
  LayoutList,
  KeyRound,
  Menu,
  Settings,
  Shield,
  Unplug,
  Webhook,
  Workflow,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { AccountMenu } from "@/components/org/account-menu";
import { ClientGate } from "@/components/org/client-gate";
import { WorkspaceSync } from "@/components/org/workspace-sync";
import { CommandPalette } from "@/components/org/command-palette";
import { ScenarioScheduler } from "@/components/org/scheduler";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useAdminAccess } from "@/lib/make/use-admin-access";
import { useMakeStore } from "@/lib/make/store";
import { cn, formatNumber } from "@/lib/utils";

const NAV = [
  { to: "/org", label: "Scenarios", icon: Workflow, exact: true },
  { to: "/org/grid", label: "Grid", icon: Grid3x3 },
  { to: "/org/templates", label: "Templates", icon: LayoutList },
  { to: "/org/connections", label: "Connections", icon: Unplug },
  { to: "/org/webhooks", label: "Webhooks", icon: Webhook },
  { to: "/org/datastores", label: "Data stores", icon: Database },
  { to: "/org/agents", label: "Agents", icon: Bot },
  { to: "/org/history", label: "History", icon: Activity },
  { to: "/org/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/org/keys", label: "Keys", icon: KeyRound },
  { to: "/org/settings", label: "Settings", icon: Settings },
];

function RequireSession({ children }: { children: React.ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return <div className="min-h-dvh bg-bg" aria-busy="true" aria-label="Loading session" />;
  }
  if (!user) return <RedirectToSignIn />;
  return <>{children}</>;
}

function SideNav({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const creditsUsed = useMakeStore((s) => s.creditsUsed);
  const creditsLimit = useMakeStore((s) => s.creditsLimit);
  const orgName = useMakeStore((s) => s.orgName);
  const billingStatus = useMakeStore((s) => s.billingStatus);
  const { isAdmin } = useAdminAccess();
  const items = (() => {
    if (!isAdmin) return NAV;
    const withCloud = [...NAV];
    const historyAt = withCloud.findIndex((item) => item.to === "/org/history");
    withCloud.splice(historyAt === -1 ? withCloud.length : historyAt, 0, { to: "/org/deploy", label: "Cloud", icon: Cloud });
    return [...withCloud, { to: "/org/admin", label: "Admin", icon: Shield }];
  })();
  return (
    <>
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <Link to="/" onClick={onNavigate}>
          <Logo />
        </Link>
        {onNavigate ? (
          <button
            type="button"
            className="inline-flex h-11 shrink-0 items-center gap-1 rounded-sm px-2 text-sm font-medium hover:bg-sunken"
            onClick={onNavigate}
            aria-label="Close menu"
          >
            <X className="size-5" />
            Close
          </button>
        ) : null}
      </div>
      <div className="px-3 py-3">
        <div className="rounded-md bg-sunken px-3 py-2">
          <p className="text-xs uppercase tracking-wider text-subtle">Workspace</p>
          <p className="truncate text-sm font-medium">{orgName}</p>
        </div>
      </div>
      <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {billingStatus === "suspended" ? (
          <p className="px-3 pb-2 text-xs text-danger">Billing is suspended. Runs are paused.</p>
        ) : null}
        {items.map((item) => {
          const active = item.exact
            ? pathname === item.to
            : pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={cn(
                "flex h-11 items-center gap-2 rounded-sm px-3 text-sm font-medium",
                active ? "bg-sunken text-fg" : "text-muted hover:bg-sunken hover:text-fg",
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="shrink-0 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {onNavigate ? (
          <button
            type="button"
            className="mb-3 flex h-11 w-full items-center justify-center gap-2 rounded-sm border border-border text-sm font-medium hover:bg-sunken"
            onClick={onNavigate}
          >
            <X className="size-4" />
            Close menu
          </button>
        ) : null}
        <p className="text-xs uppercase tracking-wider text-subtle">Operations</p>
        <p className="mt-1 text-sm tabular-nums">
          {formatNumber(creditsUsed)} / {formatNumber(creditsLimit)}
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken">
          <div className="h-full bg-primary" style={{ width: `${creditsLimit > 0 ? Math.min(100, (creditsUsed / creditsLimit) * 100) : 0}%` }} />
        </div>
        <p className="mt-2 text-[11px] text-subtle">⌘K to jump</p>
        <div className="mt-3 min-w-0">
          <AccountMenu />
        </div>
      </div>
    </>
  );
}

export function MobileMenuButton() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    setMenu(false);
  }, [pathname]);
  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);
  return (
    <>
      <button
        type="button"
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm hover:bg-sunken lg:hidden"
        aria-label="Open menu"
        onClick={() => setMenu(true)}
      >
        <Menu className="size-5" />
      </button>
      {menu ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 z-0 bg-ink/40" aria-label="Close menu" onClick={() => setMenu(false)} />
          <aside className="relative z-10 flex h-dvh w-[min(18rem,86vw)] flex-col overflow-hidden bg-surface shadow-[var(--shadow-lift)]">
            <SideNav pathname={pathname} onNavigate={() => setMenu(false)} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
export function OrgShell() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isEditor = /\/org\/scenarios\//.test(pathname);

  if (isEditor) {
    return (
      <RequireSession>
        <ClientGate>
          <WorkspaceSync />
          <ScenarioScheduler />
          <CommandPalette />
          <Outlet />
        </ClientGate>
      </RequireSession>
    );
  }

  return (
    <RequireSession>
      <ClientGate>
        <WorkspaceSync />
        <ScenarioScheduler />
        <div className="grid h-dvh grid-cols-1 bg-bg lg:grid-cols-[15rem_minmax(0,1fr)]">
          <aside className="hidden h-dvh min-h-0 flex-col overflow-hidden border-r border-border bg-surface max-lg:hidden! lg:flex">
            <SideNav pathname={pathname} />
          </aside>
          <div className="flex h-dvh min-w-0 flex-col overflow-hidden">
            <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 lg:hidden">
              <MobileMenuButton />
              <Link to="/" className="min-w-0 flex-1">
                <Logo />
              </Link>
              <AccountMenu compact />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Outlet />
            </div>
          </div>
        </div>
      </ClientGate>
    </RequireSession>
  );
}
