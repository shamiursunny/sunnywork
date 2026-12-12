import { asArray, asNumber, asString, getPath, parseJsonLoose } from "./values";
import type { Bundle } from "./types";

export type MapCtx = {
  byNumber: Record<number, Bundle>;
  byId: Record<string, Bundle>;
  vars: Record<string, unknown>;
};

export const MAPPING_FUNCTIONS: { name: string; sample: string; help: string }[] = [
  { name: "if", sample: 'if(1.body.intent = "demo"; "sales"; "other")', help: "If condition then else" },
  { name: "ifempty", sample: 'ifempty(1.body.name; "guest")', help: "Fallback when empty" },
  { name: "switch", sample: 'switch(1.body.intent; "demo"; "sales"; "support"; "help"; "other")', help: "Match value to result" },
  { name: "formatDate", sample: 'formatDate(now; "YYYY-MM-DD")', help: "Format a date" },
  { name: "parseDate", sample: "parseDate(1.body.when)", help: "Parse a date string" },
  { name: "now", sample: "now", help: "Current timestamp" },
  { name: "toLower", sample: "toLower(1.body.email)", help: "Lowercase" },
  { name: "toUpper", sample: "toUpper(1.body.name)", help: "Uppercase" },
  { name: "trim", sample: "trim(1.body.name)", help: "Trim whitespace" },
  { name: "length", sample: "length(1.body.name)", help: "String or array length" },
  { name: "substring", sample: "substring(1.body.name; 0; 8)", help: "Slice a string" },
  { name: "replace", sample: 'replace(1.body.text; "-"; " ")', help: "Replace text" },
  { name: "split", sample: 'split(1.body.tags; ",")', help: "Split a string" },
  { name: "join", sample: 'join(3.parts; ", ")', help: "Join an array" },
  { name: "contains", sample: 'contains(1.body.email; "@")', help: "Substring check" },
  { name: "get", sample: 'get(1.body; "email")', help: "Read a path" },
  { name: "map", sample: 'map(1.body.items; "email")', help: "Pluck a field from each item" },
  { name: "parseNumber", sample: "parseNumber(1.body.amount)", help: "To number" },
  { name: "empty", sample: "empty(1.body.note)", help: "True when empty" },
  { name: "sum", sample: "sum(1.body.a; 1.body.b)", help: "Add numbers" },
  { name: "avg", sample: "avg(1.body.a; 1.body.b)", help: "Average" },
  { name: "min", sample: "min(1.body.a; 1.body.b)", help: "Smallest number" },
  { name: "max", sample: "max(1.body.a; 1.body.b)", help: "Largest number" },
  { name: "round", sample: "round(1.body.amount; 2)", help: "Round to digits" },
  { name: "abs", sample: "abs(1.body.delta)", help: "Absolute value" },
  { name: "floor", sample: "floor(1.body.amount)", help: "Round down" },
  { name: "ceil", sample: "ceil(1.body.amount)", help: "Round up" },
  { name: "addDays", sample: "addDays(now; 7)", help: "Shift a date by days" },
  { name: "addHours", sample: "addHours(now; -1)", help: "Shift a date by hours" },
  { name: "startsWith", sample: 'startsWith(1.body.email; "ada")', help: "Prefix check" },
  { name: "endsWith", sample: 'endsWith(1.body.email; ".com")', help: "Suffix check" },
  { name: "first", sample: "first(1.body.items)", help: "First item" },
  { name: "last", sample: "last(1.body.items)", help: "Last item" },
  { name: "unique", sample: "unique(1.body.tags)", help: "Drop duplicates" },
  { name: "reverse", sample: "reverse(1.body.items)", help: "Reverse an array" },
  { name: "sort", sample: "sort(1.body.items)", help: "Sort as text" },
  { name: "flatten", sample: "flatten(1.body.groups)", help: "One level of nested arrays" },
  { name: "slice", sample: "slice(1.body.items; 0; 5)", help: "Part of an array" },
  { name: "and", sample: "and(1.body.paid; 1.body.shipped)", help: "True when every argument is true" },
  { name: "or", sample: "or(1.body.vip; 1.body.trial)", help: "True when any argument is true" },
  { name: "not", sample: "not(1.body.blocked)", help: "Opposite of a value" },
  { name: "encodeURL", sample: "encodeURL(1.body.q)", help: "URL-encode" },
  { name: "decodeURL", sample: "decodeURL(1.body.q)", help: "URL-decode" },
  { name: "capitalize", sample: "capitalize(1.body.name)", help: "Capitalize the first letter" },
  { name: "match", sample: 'match(1.body.text; "\\\\d+")', help: "First regular-expression match" },
];

export function evalExpr(src: string, ctx: MapCtx): unknown {
  const s = src.trim();
  if (!s) return undefined;
  const cmp = splitCompare(s);
  if (cmp) {
    const left = evalExpr(cmp.left, ctx);
    const right = evalExpr(cmp.right, ctx);
    return compare(left, cmp.op, right);
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if (s === "now") return new Date().toISOString();
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null") return null;
  const fn = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\((.*)\)\s*$/);
  if (fn) return callFn(fn[1], splitArgs(fn[2]), ctx);
  return resolvePath(s, ctx);
}

export function resolvePath(token: string, ctx: MapCtx): unknown {
  const t = token.trim();
  if (!t) return undefined;
  if (t.startsWith("var.")) {
    const fromVars = getPath(ctx.vars, t.slice(4));
    if (fromVars !== undefined) return fromVars;
  }
  const fromVarsDirect = getPath(ctx.vars, t);
  if (fromVarsDirect !== undefined) return fromVarsDirect;
  const m = t.match(/^(\d+)(?:\.(.*))?$/);
  if (m) {
    const bundle = ctx.byNumber[Number(m[1])];
    return m[2] ? getPath(bundle, m[2]) : bundle;
  }
  const id = t.match(/^([a-zA-Z0-9_-]+)(?:\.(.*))?$/);
  if (id) {
    const bundle = ctx.byId[id[1]];
    if (bundle) return id[2] ? getPath(bundle, id[2]) : bundle;
    if (!id[2] && ctx.vars && Object.prototype.hasOwnProperty.call(ctx.vars, id[1])) {
      return ctx.vars[id[1]];
    }
    const current = ctx.byNumber?.[0];
    if (current && Object.prototype.hasOwnProperty.call(current, id[1])) {
      const base = current[id[1]];
      return id[2] ? getPath((base && typeof base === "object" ? base : current), id[2]) : base;
    }
  }
  return undefined;
}

function callFn(name: string, args: string[], ctx: MapCtx): unknown {
  const a = (...i: number[]) => evalExpr(args[i[0]] ?? "", ctx);
  switch (name) {
    case "if":
      return truthy(a(0)) ? a(1) : a(2);
    case "ifempty":
      return isEmpty(a(0)) ? a(1) : a(0);
    case "switch": {
      const val = asString(a(0));
      for (let i = 1; i < args.length - 1; i += 2) {
        if (asString(evalExpr(args[i], ctx)) === val) return evalExpr(args[i + 1], ctx);
      }
      return args.length % 2 === 0 ? evalExpr(args[args.length - 1], ctx) : undefined;
    }
    case "formatDate":
      return formatDate(toDate(a(0)), asString(a(1) || "YYYY-MM-DD"));
    case "parseDate": {
      const d = toDate(a(0));
      return d ? d.toISOString() : null;
    }
    case "now":
      return new Date().toISOString();
    case "toLower":
      return asString(a(0)).toLowerCase();
    case "toUpper":
      return asString(a(0)).toUpperCase();
    case "trim":
      return asString(a(0)).trim();
    case "length": {
      const v = a(0);
      if (Array.isArray(v)) return v.length;
      if (v && typeof v === "object") return Object.keys(v).length;
      return asString(v).length;
    }
    case "substring":
      return asString(a(0)).substring(asNumber(a(1), 0), asNumber(a(2), 0) || undefined);
    case "replace":
      return asString(a(0)).split(asString(a(1))).join(asString(a(2)));
    case "split":
      return asString(a(0)).split(asString(a(1) || ","));
    case "join":
      return asArray(a(0)).map((x) => asString(x)).join(asString(a(1) || ","));
    case "contains":
      return asString(a(0)).toLowerCase().includes(asString(a(1)).toLowerCase());
    case "get":
      return getPath(a(0), asString(a(1)));
    case "map":
      return asArray(a(0)).map((item) => getPath(item, asString(a(1))));
    case "parseNumber":
      return asNumber(a(0));
    case "empty":
      return isEmpty(a(0));
    case "parseJSON":
      return parseJsonLoose(a(0));
    case "sum":
    case "add":
      return nums(args, ctx).reduce((total, n) => total + n, 0);
    case "avg": {
      const list = nums(args, ctx);
      return list.length ? list.reduce((total, n) => total + n, 0) / list.length : 0;
    }
    case "min": {
      const list = nums(args, ctx);
      return list.length ? Math.min(...list) : 0;
    }
    case "max": {
      const list = nums(args, ctx);
      return list.length ? Math.max(...list) : 0;
    }
    case "round": {
      const digits = Math.min(Math.max(asNumber(a(1), 0), 0), 8);
      const factor = 10 ** digits;
      return Math.round(asNumber(a(0)) * factor) / factor;
    }
    case "abs":
      return Math.abs(asNumber(a(0)));
    case "floor":
      return Math.floor(asNumber(a(0)));
    case "ceil":
      return Math.ceil(asNumber(a(0)));
    case "addDays":
      return shiftDate(a(0), asNumber(a(1)) * 86_400_000);
    case "addHours":
      return shiftDate(a(0), asNumber(a(1)) * 3_600_000);
    case "startsWith":
      return asString(a(0)).startsWith(asString(a(1)));
    case "endsWith":
      return asString(a(0)).endsWith(asString(a(1)));
    case "first":
      return asArray(a(0))[0];
    case "last": {
      const list = asArray(a(0));
      return list[list.length - 1];
    }
    case "unique": {
      const seen = new Set<string>();
      const out: unknown[] = [];
      for (const item of asArray(a(0))) {
        const key = item !== null && typeof item === "object" ? JSON.stringify(item) : String(item);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    }
    case "reverse":
      return [...asArray(a(0))].reverse();
    case "sort":
      return [...asArray(a(0))].sort((x, y) => asString(x).localeCompare(asString(y)));
    case "flatten":
      return asArray(a(0)).flat();
    case "slice":
      return asArray(a(0)).slice(asNumber(a(1), 0), args[2] != null && args[2] !== "" ? asNumber(a(2)) : undefined);
    case "and":
      return args.every((_, i) => truthy(evalExpr(args[i], ctx)));
    case "or":
      return args.some((_, i) => truthy(evalExpr(args[i], ctx)));
    case "not":
      return !truthy(a(0));
    case "encodeURL":
      return encodeURIComponent(asString(a(0)));
    case "decodeURL":
      try {
        return decodeURIComponent(asString(a(0)));
      } catch {
        return asString(a(0));
      }
    case "capitalize": {
      const s = asString(a(0));
      return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
    }
    case "match": {
      try {
        return asString(a(0)).match(new RegExp(asString(a(1))))?.[0] ?? "";
      } catch {
        return "";
      }
    }
    default:
      return undefined;
  }
}

function splitArgs(inside: string): string[] {
  const args: string[] = [];
  let cur = "";
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < inside.length; i++) {
    const c = inside[i];
    if (quote) {
      if (c === "\\" && i + 1 < inside.length) {
        cur += c + inside[++i];
        continue;
      }
      if (c === quote) quote = null;
      cur += c;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      cur += c;
      continue;
    }
    if (c === "(") {
      depth++;
      cur += c;
      continue;
    }
    if (c === ")") {
      depth--;
      cur += c;
      continue;
    }
    if ((c === ";" || c === ",") && depth === 0) {
      args.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

function splitCompare(s: string): { left: string; op: string; right: string } | null {
  const ops = [">=", "<=", "!=", "<>", "=", ">", "<"];
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === "(") depth++;
    else if (c === ")") depth--;
    if (depth !== 0) continue;
    for (const op of ops) {
      if (s.startsWith(op, i) && i > 0) {
        return { left: s.slice(0, i).trim(), op, right: s.slice(i + op.length).trim() };
      }
    }
  }
  return null;
}

function compare(left: unknown, op: string, right: unknown): boolean {
  if (op === ">" || op === "<" || op === ">=" || op === "<=") {
    const l = asNumber(left);
    const r = asNumber(right);
    if (op === ">") return l > r;
    if (op === "<") return l < r;
    if (op === ">=") return l >= r;
    return l <= r;
  }
  const ls = asString(left);
  const rs = asString(right);
  if (op === "!=" || op === "<>") return ls !== rs;
  return ls === rs;
}

function truthy(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  return !isEmpty(v);
}

function isEmpty(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function toDate(v: unknown): Date | null {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v;
  if (typeof v === "number") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const s = asString(v);
  if (!s) return new Date();
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

function nums(args: string[], ctx: MapCtx): number[] {
  const list = args.map((arg) => evalExpr(arg, ctx));
  if (list.length === 1 && Array.isArray(list[0])) return list[0].map((item) => asNumber(item));
  return list.map((item) => asNumber(item));
}

function shiftDate(value: unknown, ms: number): string {
  const d = toDate(value) ?? new Date();
  return new Date(d.getTime() + ms).toISOString();
}

function formatDate(d: Date | null, fmt: string): string {
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return fmt
    .replaceAll("YYYY", String(d.getFullYear()))
    .replaceAll("MM", pad(d.getMonth() + 1))
    .replaceAll("DD", pad(d.getDate()))
    .replaceAll("HH", pad(d.getHours()))
    .replaceAll("mm", pad(d.getMinutes()))
    .replaceAll("ss", pad(d.getSeconds()));
}
