import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { explainRun } from "@/lib/make/explain";
import type { Execution } from "@/lib/make/types";

export function RunInspector({
  execution,
  onClose,
  onResume,
}: {
  execution: Execution;
  onClose: () => void;
  onResume?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <p className="text-sm font-semibold">Execution</p>
          <p className="text-xs text-subtle">
            {execution.status} · {execution.operations} operations · {execution.steps.length} steps
          </p>
        </div>
        <div className="flex gap-1">
          {execution.status === "incomplete" && execution.resume && onResume ? (
            <Button size="sm" onClick={onResume}>
              Retry from failed
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <p className="rounded-md bg-sunken px-3 py-2 text-sm text-fg">{explainRun(execution)}</p>
        {execution.steps.map((step, i) => (
          <article key={`${step.moduleId}-${i}`} className="rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">{step.moduleName}</p>
              <Badge
                tone={
                  step.status === "success"
                    ? "success"
                    : step.status === "error"
                      ? "danger"
                      : step.status === "skipped" || step.status === "ignored"
                        ? "warning"
                        : "primary"
                }
              >
                {step.status}
              </Badge>
            </div>
            <p className="mt-1 text-[11px] text-subtle">
              {step.durationMs}ms
              {step.bundleCount != null ? ` · ${step.bundleCount} bundles` : ""}
              {step.cycle && step.cycle > 1 ? ` · retry ${step.cycle}` : ""}
            </p>
            {step.error ? <p className="mt-2 text-xs text-danger">{step.error}</p> : null}
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] text-muted">Input</summary>
              <pre className="mt-1 max-h-32 overflow-auto rounded-sm bg-sunken p-2 font-mono text-[11px] text-muted">
                {JSON.stringify(step.input, null, 2)}
              </pre>
            </details>
            <details className="mt-1" open={step.status === "success"}>
              <summary className="cursor-pointer text-[11px] text-muted">Output</summary>
              <pre className="mt-1 max-h-40 overflow-auto rounded-sm bg-sunken p-2 font-mono text-[11px] text-muted">
                {JSON.stringify(step.output ?? null, null, 2)}
              </pre>
            </details>
          </article>
        ))}
      </div>
    </div>
  );
}
