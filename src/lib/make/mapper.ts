import { evalExpr, resolvePath, type MapCtx } from "./functions";
import type { Bundle } from "./types";

export { asArray, asNumber, asRecord, asString, getPath, parseJsonLoose } from "./values";

const TOKEN = /\{\{\s*([^}]+?)\s*\}\}/g;

export function interpolate(template: unknown, ctx: MapCtx): unknown {
  if (typeof template === "number" || typeof template === "boolean") return template;
  if (template == null) return template;
  if (typeof template !== "string") {
    if (Array.isArray(template)) return template.map((v) => interpolate(v, ctx));
    if (typeof template === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(template)) out[k] = interpolate(v, ctx);
      return out;
    }
    return template;
  }
  const trimmed = template.trim();
  const full = trimmed.match(/^\{\{\s*([^}]+?)\s*\}\}$/);
  if (full) return resolveToken(full[1], ctx);

  return template.replace(TOKEN, (_, raw: string) => {
    const v = resolveToken(raw, ctx);
    if (v == null) return "";
    if (typeof v === "string") return v;
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  });
}

function resolveToken(raw: string, ctx: MapCtx): unknown {
  const token = raw.trim();
  if (token.includes("(") || /[=<>]/.test(token) || token === "now") {
    return evalExpr(token, ctx);
  }
  return resolvePath(token, ctx);
}

export type { Bundle };
