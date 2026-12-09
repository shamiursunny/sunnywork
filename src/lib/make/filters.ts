import { asNumber, asString, interpolate } from "./mapper";
import type { FilterGroup, FilterOp, FilterRule, RouteEdge } from "./types";

export function matchFilter(
  rule: FilterRule | undefined,
  ctx: Parameters<typeof interpolate>[1],
): boolean {
  if (!rule || !rule.field) return true;
  const left = interpolate(rule.field.includes("{{") ? rule.field : `{{${rule.field}}}`, ctx);
  const right = interpolate(rule.value ?? "", ctx);
  const ls = asString(left);
  const rs = asString(right);
  switch (rule.op) {
    case "exists":
      return left !== undefined && left !== null;
    case "notexists":
      return left === undefined || left === null;
    case "empty":
      return left == null || ls === "" || (Array.isArray(left) && left.length === 0);
    case "notempty":
      return !(left == null || ls === "" || (Array.isArray(left) && left.length === 0));
    case "equal":
      return ls === rs;
    case "notequal":
      return ls !== rs;
    case "contains":
      return ls.toLowerCase().includes(rs.toLowerCase());
    case "notcontains":
      return !ls.toLowerCase().includes(rs.toLowerCase());
    case "greater":
      return asNumber(left) > asNumber(right);
    case "less":
      return asNumber(left) < asNumber(right);
    case "gte":
      return asNumber(left) >= asNumber(right);
    case "lte":
      return asNumber(left) <= asNumber(right);
    case "startswith":
      return ls.startsWith(rs);
    case "endswith":
      return ls.endsWith(rs);
    case "matches":
      try {
        return new RegExp(rs).test(ls);
      } catch {
        return false;
      }
    default:
      return true;
  }
}

export function matchGroup(
  group: FilterGroup | undefined,
  ctx: Parameters<typeof interpolate>[1],
): boolean {
  if (!group || !group.rules.length) return true;
  if (group.combinator === "or") return group.rules.some((r) => matchFilter(r, ctx));
  return group.rules.every((r) => matchFilter(r, ctx));
}

export function matchEdge(edge: Pick<RouteEdge, "filter" | "filters">, ctx: Parameters<typeof interpolate>[1]): boolean {
  if (edge.filters && edge.filters.rules.length) return matchGroup(edge.filters, ctx);
  return matchFilter(edge.filter, ctx);
}

export function edgeFilters(edge: Pick<RouteEdge, "filter" | "filters">): FilterGroup {
  if (edge.filters && edge.filters.rules.length) return edge.filters;
  if (edge.filter && edge.filter.field) {
    return { combinator: "and", rules: [edge.filter] };
  }
  return { combinator: "and", rules: [] };
}

export const FILTER_OPS: { value: FilterOp; label: string }[] = [
  { value: "equal", label: "Equal to" },
  { value: "notequal", label: "Not equal to" },
  { value: "contains", label: "Contains" },
  { value: "notcontains", label: "Does not contain" },
  { value: "greater", label: "Greater than" },
  { value: "gte", label: "Greater than or equal" },
  { value: "less", label: "Less than" },
  { value: "lte", label: "Less than or equal" },
  { value: "startswith", label: "Starts with" },
  { value: "endswith", label: "Ends with" },
  { value: "matches", label: "Matches pattern" },
  { value: "exists", label: "Exists" },
  { value: "notexists", label: "Does not exist" },
  { value: "empty", label: "Is empty" },
  { value: "notempty", label: "Is not empty" },
];
