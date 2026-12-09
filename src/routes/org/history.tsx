import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { RunInspector } from "@/components/builder/run-inspector";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMakeStore } from "@/lib/make/store";
import { formatRelative } from "@/lib/utils";

export const Route = createFileRoute("/org/history")({ component: HistoryPage });

function HistoryPage() {
  const executions = useMakeStore((s) => s.executions);
  const audit = useMakeStore((s) => s.audit ?? []);
  const resume = useMakeStore((s) => s.resume);
  const [openId, setOpenId] = useState<string | null>(null);
  const [status, setStatus] = useState<"all" | "success" | "error" | "incomplete">("all");
  const shown = status === "all" ? executions : executions.filter((ex) => ex.status === status);
  const open = executions.find((e) => e.id === openId) ?? null;

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <h1 className="font-display text-2xl font-semibold tracking-tight">History</h1>
        <p className="mt-1 text-sm text-muted">Runs, plus an account log of creates, deletes, imports, and webhook calls.</p>
        {audit.length ? (
          <ul className="mt-4 space-y-1">
            {audit.slice(0, 8).map((event) => (
              <li key={event.id} className="text-xs text-muted">
                {formatRelative(event.at)} · {event.action} · {event.detail}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 flex gap-2">
          {(["all", "success", "error", "incomplete"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setStatus(item)}
              className={`h-9 rounded-full px-3 text-xs font-medium ${status === item ? "bg-ink text-primary-fg" : "bg-sunken text-muted"}`}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="mt-6 space-y-3">
          {shown.length === 0 ? (
            <p className="text-sm text-muted">
              {status === "all" ? "No executions yet. Open a scenario and press Run once." : `No ${status} runs in this list.`}
            </p>
          ) : (
            shown.map((ex) => (
              <article key={ex.id} className="rounded-lg border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to="/org/scenarios/$id"
                    params={{ id: ex.scenarioId }}
                    className="font-medium hover:underline"
                  >
                    {ex.scenarioName}
                  </Link>
                  <Badge
                    tone={
                      ex.status === "success" ? "success" : ex.status === "incomplete" ? "warning" : "danger"
                    }
                  >
                    {ex.status}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-subtle">
                  {formatRelative(ex.startedAt)} · {ex.operations} operations · {ex.steps.length} steps
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ex.steps.map((st, i) => (
                    <span key={i} className="rounded-full bg-sunken px-2 py-0.5 text-[11px] text-muted">
                      {st.moduleName}: {st.status}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setOpenId(ex.id)}>
                    Inspect
                  </Button>
                  {ex.status === "incomplete" && ex.resume ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        const next = await resume(ex.id);
                        if (next) {
                          toast.success("Retried from the failed module");
                          setOpenId(next.id);
                        }
                      }}
                    >
                      Retry from failed
                    </Button>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </div>
      </div>
      {open ? (
        <aside className="hidden w-[380px] shrink-0 border-l border-border md:block">
          <RunInspector execution={open} onClose={() => setOpenId(null)} />
        </aside>
      ) : null}
      {open ? (
        <div className="fixed inset-x-0 bottom-0 top-16 z-30 overflow-y-auto bg-surface md:hidden">
          <RunInspector execution={open} onClose={() => setOpenId(null)} />
        </div>
      ) : null}
    </div>
  );
}
