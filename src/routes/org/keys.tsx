import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uid } from "@/lib/make/ids";

export const Route = createFileRoute("/org/keys")({ component: KeysPage });

function KeysPage() {
  const [keys, setKeys] = useState([{ id: "key_live", name: "Workspace", token: "mk_live_7f3a", createdAt: "2026-08-12" }]);
  const [name, setName] = useState("");
  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">API keys</h1>
      <p className="mt-1 text-sm text-muted">Keys for the SUNNYWORK API and MCP. Stored only in this browser.</p>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          setKeys((k) => [{ id: uid("key"), name: name.trim(), token: `mk_${uid("").slice(-8)}`, createdAt: new Date().toISOString().slice(0, 10) }, ...k]);
          setName("");
          toast.success("Key created");
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name" className="max-w-xs" />
        <Button type="submit">Create key</Button>
      </form>
      <div className="mt-6 overflow-hidden rounded-lg border border-border bg-surface">
        {keys.map((k) => (
          <div key={k.id} className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0">
            <div>
              <p className="font-medium">{k.name}</p>
              <p className="font-mono text-xs text-subtle">{k.token}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setKeys((list) => list.filter((x) => x.id !== k.id))}>
              Revoke
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
