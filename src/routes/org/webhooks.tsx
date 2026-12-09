import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { objectToFields, type FieldLeaf } from "@/lib/make/schema";
import { useMakeStore } from "@/lib/make/store";
import { formatRelative } from "@/lib/utils";

function flattenLeaves(leaves: FieldLeaf[], acc: FieldLeaf[] = []): FieldLeaf[] {
  for (const leaf of leaves) {
    acc.push(leaf);
    if (leaf.children?.length) flattenLeaves(leaf.children, acc);
  }
  return acc;
}

export const Route = createFileRoute("/org/webhooks")({ component: WebhooksPage });

function WebhooksPage() {
  const webhooks = useMakeStore((s) => s.webhooks);
  const scenarios = useMakeStore((s) => s.scenarios);
  const addWebhook = useMakeStore((s) => s.addWebhook);
  const removeWebhook = useMakeStore((s) => s.removeWebhook);
  const fireWebhook = useMakeStore((s) => s.fireWebhook);
  const rotateWebhook = useMakeStore((s) => s.rotateWebhook);
  const [name, setName] = useState("");
  const [scenarioId, setScenarioId] = useState(scenarios[0]?.id ?? "");
  const [payloads, setPayloads] = useState<Record<string, string>>({});

  return (
    <div className="flex-1 p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Webhooks</h1>
      <p className="mt-1 text-sm text-muted">Unique URLs that start a scenario. Send a test payload to determine its structure.</p>
      <form
        className="mt-6 flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 md:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          addWebhook(name.trim(), scenarioId || undefined);
          setName("");
          toast.success("Webhook created");
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        <select
          className="h-10 rounded-sm border border-border bg-surface px-3 text-sm"
          value={scenarioId}
          onChange={(e) => setScenarioId(e.target.value)}
        >
          <option value="">No scenario</option>
          {scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Button type="submit">Create</Button>
      </form>
      <div className="mt-6 space-y-4">
        {webhooks.map((w) => {
          const leaves = flattenLeaves(objectToFields(w.lastPayload));
          return (
            <article key={w.id} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-medium">{w.name}</h2>
                  <p className="break-all font-mono text-xs text-subtle">
                    {typeof window === "undefined" ? `/api/hooks/${w.token}` : `${window.location.origin}/api/hooks/${w.token}`}
                  </p>
                  <p className="text-[11px] text-subtle">POST JSON here. The saved account runs the attached scenario.</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      rotateWebhook(w.id);
                      toast.success("Webhook URL rotated. The old token no longer matches.");
                    }}
                  >
                    Rotate secret
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => removeWebhook(w.id)}>
                    Delete
                  </Button>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">
                {w.scenarioId ? scenarios.find((s) => s.id === w.scenarioId)?.name : "Unlinked"} ·{" "}
                {w.lastAt ? `last ${formatRelative(w.lastAt)}` : "never fired"}
              </p>
              <Textarea
                className="mt-3 font-mono text-xs"
                value={payloads[w.id] ?? JSON.stringify(w.lastPayload ?? { ping: true }, null, 2)}
                onChange={(e) => setPayloads((p) => ({ ...p, [w.id]: e.target.value }))}
              />
              <Button
                className="mt-3"
                size="sm"
                onClick={async () => {
                  try {
                    const body = JSON.parse(payloads[w.id] ?? JSON.stringify(w.lastPayload ?? { ping: true }));
                    const exec = await fireWebhook(w.id, body);
                    toast[exec?.status === "success" ? "success" : "error"](
                      exec ? `Fired · ${exec.operations} ops · structure captured` : "No scenario linked",
                    );
                  } catch {
                    toast.error("Payload must be JSON");
                  }
                }}
              >
                Send test payload
              </Button>
              {leaves.length ? (
                <div className="mt-4 rounded-md bg-sunken p-3">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">
                    Determined data structure
                  </p>
                  <ul className="space-y-1 font-mono text-[11px] text-muted">
                    {leaves.map((leaf) => (
                      <li key={leaf.path}>
                        {leaf.path} · {leaf.type} · {leaf.preview}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
