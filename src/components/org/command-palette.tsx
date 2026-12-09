import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { isAdminEmail } from "@/lib/make/admin";
import { useMakeStore } from "@/lib/make/store";

const PAGES = [
  { to: "/org", label: "Scenarios" },
  { to: "/org/connections", label: "Connections" },
  { to: "/org/datastores", label: "Data stores" },
  { to: "/org/history", label: "History" },
  { to: "/org/analytics", label: "Analytics" },
  { to: "/org/rollout", label: "Rollout" },
  { to: "/org/settings", label: "Profile & settings" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const scenarios = useMakeStore((s) => s.scenarios);
  const { user } = useCurrentUserState();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        setQ("");
      } else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = [
      ...PAGES,
      ...(isAdminEmail(user?.primaryEmail) ? [{ to: "/org/admin", label: "Admin" }] : []),
      ...scenarios.map((sc) => ({ to: `/org/scenarios/${sc.id}`, label: sc.name })),
    ];
    if (!s) return list.slice(0, 12);
    return list.filter((i) => i.label.toLowerCase().includes(s)).slice(0, 12);
  }, [q, scenarios, user?.primaryEmail]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-start bg-ink/40 px-4 pt-[12vh]" onClick={() => setOpen(false)}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-lg border border-border bg-surface shadow-[var(--shadow-lift)]"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Jump to a scenario or page…"
          className="h-12 w-full border-b border-border bg-transparent px-4 text-sm outline-none"
        />
        <ul className="max-h-80 overflow-y-auto py-1">
          {items.length ? (
            items.map((item) => (
              <li key={item.to}>
                <button
                  type="button"
                  className="flex w-full px-4 py-2.5 text-left text-sm hover:bg-sunken"
                  onClick={() => {
                    setOpen(false);
                    void navigate({ to: item.to as never });
                  }}
                >
                  {item.label}
                </button>
              </li>
            ))
          ) : (
            <li className="px-4 py-6 text-sm text-muted">No matches</li>
          )}
        </ul>
        <p className="border-t border-border px-4 py-2 text-[11px] text-subtle">⌘K to close</p>
      </div>
    </div>
  );
}
