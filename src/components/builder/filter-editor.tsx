import { FILTER_OPS, edgeFilters } from "@/lib/make/filters";
import type { FilterGroup, FilterOp, RouteEdge, RouteKind } from "@/lib/make/types";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

function emptyRule() {
  return { field: "", op: "equal" as FilterOp, value: "" };
}

export function FilterEditor({
  edge,
  showKind,
  onChange,
  onDelete,
}: {
  edge: RouteEdge;
  showKind?: boolean;
  onChange: (patch: Partial<RouteEdge>) => void;
  onDelete?: () => void;
}) {
  const group: FilterGroup = edgeFilters(edge);

  function setGroup(next: FilterGroup) {
    onChange({
      filters: next,
      filter: next.rules[0],
    });
  }

  return (
    <div className="mb-3 rounded-md border border-border p-3">
      <div className="mb-2 flex items-center gap-2">
        <Input
          placeholder="Route label"
          value={edge.label ?? ""}
          onChange={(e) => onChange({ label: e.target.value })}
        />
        {onDelete ? (
          <Button variant="ghost" size="sm" onClick={onDelete}>
            Remove
          </Button>
        ) : null}
      </div>
      {showKind ? (
        <label className="mb-2 flex items-center gap-2 text-xs">
          <span className="text-muted">Route type</span>
          <select
            className="h-9 flex-1 rounded-sm border border-border bg-surface px-2 text-sm"
            value={edge.kind ?? "default"}
            onChange={(e) => onChange({ kind: e.target.value as RouteKind })}
          >
            <option value="default">Default</option>
            <option value="fallback">Fallback (otherwise)</option>
            <option value="error">Error handler</option>
          </select>
        </label>
      ) : null}
      {edge.kind === "fallback" || edge.kind === "error" ? (
        <p className="text-[11px] text-subtle">
          {edge.kind === "fallback"
            ? "Runs only when no other route matches the bundle."
            : "Runs when the previous module throws."}
        </p>
      ) : (
        <>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-[11px] text-subtle">Match</span>
            <select
              className="h-8 rounded-sm border border-border bg-surface px-2 text-xs"
              value={group.combinator}
              onChange={(e) => setGroup({ ...group, combinator: e.target.value as "and" | "or" })}
            >
              <option value="and">all (AND)</option>
              <option value="or">any (OR)</option>
            </select>
          </div>
          {group.rules.map((rule, i) => (
            <div key={i} className="mb-2 grid grid-cols-[1fr_auto] gap-2">
              <Input
                placeholder="Field e.g. 1.body.intent"
                value={rule.field}
                onChange={(e) => {
                  const rules = group.rules.map((r, idx) => (idx === i ? { ...r, field: e.target.value } : r));
                  setGroup({ ...group, rules });
                }}
              />
              <button
                type="button"
                className="text-xs text-muted hover:text-danger"
                onClick={() => setGroup({ ...group, rules: group.rules.filter((_, idx) => idx !== i) })}
              >
                ×
              </button>
              <select
                className="h-10 rounded-sm border border-border bg-surface px-2 text-sm"
                value={rule.op}
                onChange={(e) => {
                  const rules = group.rules.map((r, idx) =>
                    idx === i ? { ...r, op: e.target.value as FilterOp } : r,
                  );
                  setGroup({ ...group, rules });
                }}
              >
                {FILTER_OPS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <Input
                placeholder="Value"
                value={rule.value ?? ""}
                onChange={(e) => {
                  const rules = group.rules.map((r, idx) => (idx === i ? { ...r, value: e.target.value } : r));
                  setGroup({ ...group, rules });
                }}
              />
            </div>
          ))}
          <button
            type="button"
            className="text-xs font-medium text-primary"
            onClick={() => setGroup({ ...group, rules: [...group.rules, emptyRule()] })}
          >
            + Add condition
          </button>
        </>
      )}
    </div>
  );
}
