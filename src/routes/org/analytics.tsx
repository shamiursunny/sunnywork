import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { metricsByScenario, metricsCsv, moduleHotspots, profileStores, runsByDay, summarizeRuns } from "@/lib/make/insights";
import { useMakeStore } from "@/lib/make/store";
import { formatNumber } from "@/lib/utils";

export const Route = createFileRoute("/org/analytics")({ component: AnalyticsPage });

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <p className="text-xs uppercase tracking-wider text-subtle">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function AnalyticsPage() {
  const executions = useMakeStore((s) => s.executions);
  const scenarios = useMakeStore((s) => s.scenarios);
  const stores = useMakeStore((s) => s.stores);
  const totals = useMemo(() => summarizeRuns(executions), [executions]);
  const byScenario = useMemo(() => metricsByScenario(scenarios, executions), [scenarios, executions]);
  const hotspots = useMemo(() => moduleHotspots(executions), [executions]);
  const days = useMemo(() => runsByDay(executions), [executions]);
  const profiles = useMemo(() => profileStores(stores), [stores]);
  const peak = Math.max(1, ...days.map((day) => day.runs));

  function download() {
    const blob = new Blob([metricsCsv(byScenario)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "scenario-metrics.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Analytics</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Success, latency, and data-store shape from the runs kept in this workspace. History stores the latest 20 runs,
            so older volume is not in these numbers.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={download} disabled={!byScenario.length}>
          Download CSV
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Runs" value={formatNumber(totals.runs)} />
        <Stat label="Success" value={`${totals.successRate}%`} />
        <Stat label="Median" value={`${formatNumber(totals.medianMs)} ms`} />
        <Stat label="P95" value={`${formatNumber(totals.p95Ms)} ms`} />
      </div>

      <section className="mt-8">
        <h2 className="text-sm font-medium">Last 14 days</h2>
        <div className="mt-3 flex h-28 items-end gap-1">
          {days.map((day) => (
            <div key={day.day} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div
                className="w-full rounded-sm bg-primary"
                style={{ height: `${Math.max(4, Math.round((day.runs / peak) * 96))}px` }}
                title={`${day.day}: ${day.runs} runs, ${day.errors} errors`}
              />
              <span className="text-[10px] text-subtle">{day.day.slice(5)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium">By scenario</h2>
        <div className="mt-3 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-sunken text-xs uppercase tracking-wider text-subtle">
              <tr>
                <th className="px-3 py-2 font-medium">Scenario</th>
                <th className="px-3 py-2 font-medium">Runs</th>
                <th className="px-3 py-2 font-medium">Success</th>
                <th className="px-3 py-2 font-medium">Errors</th>
                <th className="px-3 py-2 font-medium">Ops</th>
                <th className="px-3 py-2 font-medium">P95</th>
              </tr>
            </thead>
            <tbody>
              {byScenario.map((row) => (
                <tr key={row.id} className="border-t border-border">
                  <td className="px-3 py-2">
                    {row.name}
                    {!row.on ? <span className="ml-2 text-xs text-subtle">off</span> : null}
                  </td>
                  <td className="px-3 py-2">{row.runs}</td>
                  <td className="px-3 py-2">{row.runs ? `${row.successRate}%` : "—"}</td>
                  <td className="px-3 py-2">{row.error}</td>
                  <td className="px-3 py-2">{formatNumber(row.operations)}</td>
                  <td className="px-3 py-2">{row.runs ? `${formatNumber(row.p95Ms)} ms` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium">Modules that fail</h2>
        {hotspots.some((row) => row.failures > 0) ? (
          <ul className="mt-3 space-y-2">
            {hotspots
              .filter((row) => row.failures > 0)
              .map((row) => (
                <li key={`${row.appId}-${row.name}`} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                  <span>
                    {row.name} <span className="text-subtle">{row.appId}</span>
                  </span>
                  <span className="text-muted">
                    {row.failures} / {row.runs}
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted">No failed steps in the stored runs.</p>
        )}
      </section>

      <section className="mt-8 pb-8">
        <h2 className="text-sm font-medium">Data stores</h2>
        {profiles.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No data stores yet.</p>
        ) : (
          <div className="mt-3 space-y-3">
            {profiles.map((store) => (
              <article key={store.id} className="rounded-lg border border-border bg-surface p-4">
                <p className="font-medium">{store.name}</p>
                <p className="mt-1 text-xs text-subtle">
                  {formatNumber(store.records)} records
                  {store.uniqueKey ? ` · unique key ${store.uniqueKey}` : " · no unique key"}
                  {store.duplicateKeys ? ` · ${store.duplicateKeys} duplicate keys` : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {store.columns.map((column) => (
                    <span key={column.key} className="rounded-full bg-sunken px-2 py-1 text-[11px] text-muted">
                      {column.key}: {column.filled} filled / {column.empty} empty
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
