import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth/client";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const user = useCurrentUser();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;
  const label = user.displayName ?? user.primaryEmail ?? "Account";
  const initial = label.charAt(0).toUpperCase();

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={cn(
          "flex max-w-full items-center gap-2 rounded-sm text-left hover:bg-sunken",
          compact ? "size-9 justify-center" : "w-full px-2 py-1.5",
        )}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {user.profileImageUrl ? (
          <img src={user.profileImageUrl} alt="" className="size-8 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-semibold text-primary">
            {initial}
          </span>
        )}
        {compact ? null : (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{label}</span>
            <span className="block truncate text-[11px] text-subtle">{user.primaryEmail ?? "Core plan"}</span>
          </span>
        )}
      </button>
      {open ? (
        <div
          role="menu"
          className={cn(
            "absolute z-50 w-56 rounded-md border border-border bg-surface py-1 shadow-[var(--shadow-lift)]",
            compact ? "right-0 top-11" : "bottom-12 left-0",
          )}
        >
          <div className="border-b border-border px-3 py-2">
            <p className="truncate text-sm font-medium">{label}</p>
            <p className="truncate text-xs text-subtle">{user.primaryEmail}</p>
          </div>
          <Link
            to="/org/settings"
            role="menuitem"
            className="block px-3 py-2 text-sm hover:bg-sunken"
            onClick={() => setOpen(false)}
          >
            Profile & settings
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            className="block w-full px-3 py-2 text-left text-sm text-danger hover:bg-sunken disabled:opacity-60"
            onClick={() => {
              setSigningOut(true);
              void signOut("/login").catch(() => setSigningOut(false));
            }}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
