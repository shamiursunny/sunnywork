export function tokenize(text: string): string[] {
  const seen = new Set<string>();
  for (const token of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (token.length >= 2) seen.add(token);
  }
  return [...seen];
}

export function chunkText(text: string, size = 800, overlap = 120): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const width = Math.max(200, Math.floor(size) || 800);
  const step = Math.max(100, width - Math.max(0, Math.min(width - 1, Math.floor(overlap) || 0)));
  const chunks: string[] = [];
  for (let at = 0; at < clean.length; at += step) {
    const chunk = clean.slice(at, at + width).trim();
    if (chunk) chunks.push(chunk);
    if (at + width >= clean.length) break;
  }
  return chunks;
}

export type KnowledgeHit = { text: string; score: number; index: number };

export function searchChunks(query: string, docs: string[], limit = 3): KnowledgeHit[] {
  const terms = tokenize(query);
  if (!terms.length || !docs.length) return [];
  const cap = Math.max(1, Math.floor(limit) || 3);
  const hits: KnowledgeHit[] = [];
  docs.forEach((text, index) => {
    const tokens = tokenize(text);
    if (!tokens.length) return;
    const counts = new Map<string, number>();
    for (const token of tokens) counts.set(token, (counts.get(token) || 0) + 1);
    const matched = terms.filter((term) => counts.has(term));
    if (!matched.length) return;
    const recall = matched.length / terms.length;
    const density = matched.reduce((sum, term) => sum + Math.min(3, counts.get(term) || 0), 0) / (tokens.length || 1);
    hits.push({ text, score: Number((recall + density).toFixed(4)), index });
  });
  return hits.sort((a, b) => b.score - a.score).slice(0, cap);
}

export type EvaluationCheck = { name: string; pass: boolean; detail?: string };
export type EvaluationResult = { pass: boolean; score: number; checks: EvaluationCheck[] };

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export function evaluateOutput(value: unknown, checksRaw: unknown): EvaluationResult {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  const checks: EvaluationCheck[] = [];
  let spec: Record<string, unknown> = asRecord(checksRaw);
  if (typeof checksRaw === "string" && checksRaw.trim()) {
    try {
      spec = asRecord(JSON.parse(checksRaw));
    } catch {
      spec = { contains: checksRaw };
    }
  }
  const contains = spec.contains;
  const needles = Array.isArray(contains) ? contains.map(String) : contains != null && contains !== "" ? [String(contains)] : [];
  for (const needle of needles) {
    checks.push({ name: `contains "${needle}"`, pass: text.includes(needle) });
  }
  const notContains = spec.notContains;
  const forbidden = Array.isArray(notContains) ? notContains.map(String) : notContains != null && notContains !== "" ? [String(notContains)] : [];
  for (const needle of forbidden) {
    checks.push({ name: `not contains "${needle}"`, pass: !text.includes(needle) });
  }
  if (typeof spec.regex === "string" && spec.regex) {
    let pass = false;
    let detail: string | undefined;
    try {
      pass = new RegExp(spec.regex).test(text);
    } catch (err) {
      detail = err instanceof Error ? err.message : "invalid regex";
    }
    checks.push({ name: `matches /${spec.regex}/`, pass, ...(detail ? { detail } : {}) });
  }
  const requiredKeys = Array.isArray(spec.requiredKeys) ? spec.requiredKeys.map(String) : [];
  if (requiredKeys.length) {
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = asRecord(JSON.parse(text));
    } catch {
      parsed = null;
    }
    for (const key of requiredKeys) {
      checks.push({ name: `has key "${key}"`, pass: Boolean(parsed && key in parsed) });
    }
  }
  const minLength = Number(spec.minLength);
  if (Number.isFinite(minLength) && minLength > 0) {
    checks.push({ name: `length >= ${minLength}`, pass: text.length >= minLength });
  }
  const maxLength = Number(spec.maxLength);
  if (Number.isFinite(maxLength) && maxLength > 0) {
    checks.push({ name: `length <= ${maxLength}`, pass: text.length <= maxLength });
  }
  const passed = checks.filter((check) => check.pass).length;
  return {
    pass: checks.every((check) => check.pass),
    score: checks.length ? Number((passed / checks.length).toFixed(4)) : 1,
    checks,
  };
}
