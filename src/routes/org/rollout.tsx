import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { rolloutFindings } from "@/lib/make/insights";
import { useMakeStore } from "@/lib/make/store";

export const Route = createFileRoute("/org/rollout")({ component: RolloutPage });

const TASKS = [
  { id: "owner", label: "Name the customer owner and the person who gets failure alerts." },
  { id: "timezone", label: "Confirm the workspace timezone matches the customer's local day." },
  { id: "dry-run", label: "Dry-run every scenario that will be turned on." },
  { id: "webhooks", label: "Give the customer the webhook URLs they must call, and no others." },
  { id: "rollback", label: "Write how to turn the scenarios off if the first live hour fails." },
];

const STORAGE_KEY = "make-handoff-v1";

function loadHandoff(): { notes: string; done: string[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { notes: "", done: [] };
    const parsed = JSON.parse(raw) as { notes?: unknown; done?: unknown };
    return {
      notes: typeof parsed.notes === "string" ? parsed.notes.slice(0, 4000) : "",
      done: Array.isArray(parsed.done) ? parsed.done.filter((item) => typeof item === "string") : [],
    };
  } catch {
    return { notes: "", done: [] };
  }
}

function RolloutPage() {
  const scenarios = useMakeStore((s) => s.scenarios);
  const connections = useMakeStore((s) => s.connections);
  const webhooks = useMakeStore((s) => s.webhooks);
  const stores = useMakeStore((s) => s.stores);
  const failureWebhook = useMakeStore((s) => s.failureWebhook);
  const plan = useMakeStore((s) => s.plan);
  const findings = rolloutFindings({ scenarios, connections, webhooks, stores, failureWebhook, plan });
  const blocks = findings.filter((item) => item.level === "block");
  const warns = findings.filter((item) => item.level === "warn");
  const [notes, setNotes] = useState("");
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = loadHandoff();
    setNotes(saved.notes);
    setDone(saved.done);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ notes, done }));
  }, [notes, done, ready]);

  function toggle(id: string) {
    setDone((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  const live = scenarios.filter((scenario) => scenario.status === "on").length;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
      <h1 className="font-display text-2xl font-semibold tracking-tight">Rollout</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        What has to be true before this workspace is handed to a customer. Checks read the current scenarios, connections,
        webhooks, and data stores. Nothing here turns a scenario on or off.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-subtle">Live scenarios</p>
          <p className="mt-1 font-display text-2xl font-semibold">{live}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-subtle">Blockers</p>
          <p className="mt-1 font-display text-2xl font-semibold">{blocks.length}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-subtle">Warnings</p>
          <p className="mt-1 font-display text-2xl font-semibold">{warns.length}</p>
        </div>
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-medium">Automatic checks</h2>
        {findings.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No blockers or warnings. The checklist below is still yours to confirm.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {findings.map((item) => (
              <li key={item.id} className="rounded-md border border-border px-3 py-2 text-sm">
                <p className="font-medium">
                  <span className={item.level === "block" ? "text-danger" : "text-muted"}>{item.level === "block" ? "Block" : "Warn"}</span>
                  {" · "}
                  {item.title}
                </p>
                <p className="mt-1 text-muted">{item.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium">Handoff checklist</h2>
        <ul className="mt-3 space-y-2">
          {TASKS.map((task) => (
            <li key={task.id}>
              <label className="flex items-start gap-3 rounded-md border border-border px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={done.includes(task.id)}
                  onChange={() => toggle(task.id)}
                />
                <span>{task.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 pb-8">
        <h2 className="text-sm font-medium">Field notes</h2>
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value.slice(0, 4000))}
          placeholder="Customer context, who approved go-live, and what to roll back."
          className="mt-3 min-h-32 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        />
        <p className="mt-1 text-xs text-subtle">Saved in this browser only. API keys are not written here.</p>
      </section>
    </div>
  );
}
