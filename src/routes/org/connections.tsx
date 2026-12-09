import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AppIcon } from "@/components/app-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APPS } from "@/lib/make/catalog";
import { probeConnection } from "@/lib/make/server-fns";
import { useMakeStore } from "@/lib/make/store";
import { formatRelative } from "@/lib/utils";

export const Route = createFileRoute("/org/connections")({ component: ConnectionsPage });

function ConnectionsPage() {
  const connections = useMakeStore((s) => s.connections);
  const addConnection = useMakeStore((s) => s.addConnection);
  const removeConnection = useMakeStore((s) => s.removeConnection);
  const setConnection = useMakeStore((s) => s.setConnection);
  const [appId, setAppId] = useState("slack");
  const [name, setName] = useState("");
  const [account, setAccount] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const test = async (id: string, app: string, secret: string, acct: string) => {
    setBusy(id);
    const res = await probeConnection({ data: { appId: app, token: secret, account: acct } });
    setBusy(null);
    if (res.ok) {
      setConnection(id, { status: "valid", live: true, secret, account: res.detail || acct });
      toast.success(`Live: ${res.detail}`);
    } else if (secret.trim()) {
      setConnection(id, { status: "error", live: false, secret });
      toast.error(res.error);
    } else {
      toast.error(res.error);
    }
  };

  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Connections</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Demo rows are not authorized. Paste a vendor token and Test. This app does not open Slack, Google, or Shopify’s
        consent screen — that needs your own OAuth client.
      </p>
      <form
        className="mt-6 grid gap-3 rounded-lg border border-border bg-surface p-4 md:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const c = addConnection(appId, name.trim(), account.trim(), token.trim());
          setName("");
          setToken("");
          if (token.trim()) void test(c.id, appId, token.trim(), account.trim());
          else toast.message("Saved as not connected. Paste a token and Test.");
        }}
      >
        <select
          className="h-10 rounded-sm border border-border bg-surface px-3 text-sm"
          value={appId}
          onChange={(e) => setAppId(e.target.value)}
        >
          {APPS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Connection name" />
        <Input value={account} onChange={(e) => setAccount(e.target.value)} placeholder="Account or shop domain" />
        <Input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="API token" />
        <Button type="submit">Add</Button>
      </form>
      <div className="mt-6 overflow-hidden rounded-lg border border-border bg-surface">
        {connections.map((c) => (
          <ConnectionRow
            key={c.id}
            name={c.name}
            account={c.account}
            appId={c.appId}
            live={Boolean(c.live)}
            status={c.status}
            createdAt={c.createdAt}
            busy={busy === c.id}
            onTest={(secret) => test(c.id, c.appId, secret, c.account)}
            onRemove={() => removeConnection(c.id)}
          />
        ))}
      </div>
    </div>
  );
}

function ConnectionRow({
  name,
  account,
  appId,
  live,
  status,
  createdAt,
  busy,
  onTest,
  onRemove,
}: {
  name: string;
  account: string;
  appId: string;
  live: boolean;
  status: "valid" | "error";
  createdAt: string;
  busy: boolean;
  onTest: (secret: string) => void;
  onRemove: () => void;
}) {
  const [secret, setSecret] = useState("");
  const label = live && status === "valid" ? "live" : "not connected";
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 last:border-0">
      <AppIcon appId={appId} size={32} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-xs text-subtle">{account}</p>
      </div>
      <Badge tone={label === "live" ? "success" : "neutral"}>{label}</Badge>
      <span className="hidden text-xs text-subtle sm:inline">{formatRelative(createdAt)}</span>
      <Input
        type="password"
        className="h-9 w-40"
        value={secret}
        placeholder="Token"
        onChange={(e) => setSecret(e.target.value)}
      />
      <Button variant="ghost" size="sm" disabled={busy} onClick={() => onTest(secret)}>
        {busy ? "Testing…" : "Test"}
      </Button>
      <Button variant="ghost" size="sm" onClick={onRemove}>
        Remove
      </Button>
    </div>
  );
}