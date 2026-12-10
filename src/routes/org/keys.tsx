import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createMyApiKey, listMyApiKeys, revokeMyApiKey } from "@/lib/make/api-key-actions";

export const Route = createFileRoute("/org/keys")({ component: KeysPage });

type KeyInfo = { id: string; name: string; prefix: string; createdAt: string; lastUsedAt: string | null };

function KeysPage() {
  const [keys, setKeys] = useState<KeyInfo[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [freshToken, setFreshToken] = useState("");

  function reload() {
    void listMyApiKeys()
      .then((res) => setKeys(res.keys))
      .catch(() => toast.error("Could not load API keys."));
  }

  useEffect(reload, []);

  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">API keys</h1>
      <p className="mt-1 max-w-xl text-sm text-muted">
        Keys authenticate the REST API (`/api/v1/me`, `/api/v1/scenarios`) and the MCP server (`/api/mcp`) as this
        account. Only a hash is stored — the full key is shown once, at creation. Revoke any key you no longer trust.
      </p>

      {freshToken ? (
        <div className="mt-6 max-w-xl rounded-lg border border-primary/40 bg-primary/5 p-4">
          <p className="text-sm font-medium">New key — copy it now, it will not be shown again</p>
          <p className="mt-2 break-all rounded-md bg-surface px-3 py-2 font-mono text-xs">{freshToken}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => {
              void navigator.clipboard?.writeText(freshToken).then(
                () => toast.success("Copied"),
                () => toast.error("Copy failed — select the key and copy manually."),
              );
            }}
          >
            Copy key
          </Button>
        </div>
      ) : null}

      <form
        className="mt-6 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          void createMyApiKey({ data: { name: name.trim() } })
            .then((res) => {
              setBusy(false);
              setFreshToken(res.token);
              setName("");
              reload();
              toast.success("API key created");
            })
            .catch(() => {
              setBusy(false);
              toast.error("Could not create the API key.");
            });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name (e.g. MCP server)" className="flex-1" />
        <Button type="submit" disabled={busy}>
          {busy ? "Creating…" : "Create key"}
        </Button>
      </form>

      <div className="mt-6 max-w-3xl overflow-hidden rounded-lg border border-border bg-surface">
        {keys.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">No active keys. Create one to connect an MCP client or the REST API.</p>
        ) : (
          keys.map((key) => (
            <div key={key.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0">
              <div>
                <p className="font-medium">{key.name}</p>
                <p className="font-mono text-xs text-subtle">{key.prefix}</p>
                <p className="text-xs text-subtle">
                  Created {key.createdAt.slice(0, 10)} · Last used {key.lastUsedAt ? key.lastUsedAt.slice(0, 10) : "never"}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  void revokeMyApiKey({ data: { id: key.id } })
                    .then((res) => {
                      setBusy(false);
                      if (!res.ok) {
                        toast.error(res.error);
                        return;
                      }
                      reload();
                      toast.success("Key revoked");
                    })
                    .catch(() => {
                      setBusy(false);
                      toast.error("Could not revoke the key.");
                    });
                }}
              >
                Revoke
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
