import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { AccountMenu } from "@/components/org/account-menu";
import { SignedIn, SignedOut } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";

const LINKS = [
  { to: "/product", label: "Product" },
  { to: "/apps", label: "Apps" },
  { to: "/templates", label: "Templates" },
  { to: "/pricing", label: "Pricing" },
];

function AuthActions({ onNavigate }: { onNavigate?: () => void }) {
  const { isPending } = useCurrentUserState();
  if (isPending) {
    return <div className="h-8 w-28 animate-pulse rounded-sm bg-sunken" aria-hidden="true" />;
  }
  return (
    <>
      <SignedOut>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/login" onClick={onNavigate}>
            Log in
          </Link>
        </Button>
        <Button size="sm" asChild>
          <Link to="/login" onClick={onNavigate}>
            Get started free
          </Link>
        </Button>
      </SignedOut>
      <SignedIn>
        <Button size="sm" asChild>
          <Link to="/org" onClick={onNavigate}>
            Open workspace
          </Link>
        </Button>
        <AccountMenu compact />
      </SignedIn>
    </>
  );
}

export function MarketingNav({ dark = false }: { dark?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b backdrop-blur-md",
        dark ? "border-white/10 bg-ink/80 text-primary-fg" : "border-border/80 bg-bg/80",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className={cn("flex items-center", dark && "text-primary-fg")}>
          <Logo />
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="hover:text-fg">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <AuthActions />
        </div>
        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-sm md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open ? (
        <div className="border-t border-border bg-surface px-4 py-4 md:hidden">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium">Menu</p>
            <button
              type="button"
              className="inline-flex h-11 items-center gap-1 rounded-sm px-2 text-sm font-medium hover:bg-sunken"
              onClick={() => setOpen(false)}
            >
              <X className="size-5" />
              Close
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="rounded-sm px-3 py-3 text-sm font-medium hover:bg-sunken"
                onClick={() => setOpen(false)}
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2">
              <AuthActions onNavigate={() => setOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
