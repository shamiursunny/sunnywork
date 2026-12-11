import { createServerFn } from "@tanstack/react-start";
import { lookup } from "node:dns/promises";
import { authMiddleware } from "@/lib/auth/middleware";
import { APPS } from "./catalog";
import { tooMany } from "./guard";
import { isBlockedAddress, isBlockedHost } from "./net-guard";

function overLimit(context: unknown, bucket: string, limit: number): { ok: false; error: string } | null {
  const id = (context as { userId?: string }).userId || "user";
  if (tooMany(`${bucket}:${id}`, limit)) {
    return { ok: false, error: "Too many requests. Wait a minute and try again." };
  }
  return null;
}

async function callerIsAdmin(context: unknown): Promise<boolean> {
  const userId = (context as { userId?: string }).userId;
  if (!userId) return false;
  const { callerIsAdmin: check } = await import("@/lib/make/admin-access.server");
  return check(userId);
}

const HOP_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "upgrade",
  "te",
  "trailer",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
]);

async function resolvesToBlockedHost(hostname: string): Promise<boolean> {
  if (isBlockedHost(hostname)) return true;
  try {
    const found = await lookup(hostname, { all: true, verbatim: true });
    return found.length === 0 || found.some((item) => isBlockedAddress(item.address));
  } catch {
    return true;
  }
}

async function safeFetch(
  raw: string,
  init: RequestInit & { headers?: Record<string, string> },
  httpsOnly = false,
): Promise<{ ok: true; status: number; headers: Record<string, string>; bodyText: string } | { ok: false; error: string }> {
  let current: URL;
  try {
    current = new URL(raw);
  } catch {
    return { ok: false, error: "Invalid URL" };
  }
  const headers = { ...(init.headers ?? {}) };
  for (const key of Object.keys(headers)) {
    const value = headers[key];
    if (HOP_HEADERS.has(key.toLowerCase()) || /[\r\n]/.test(key) || /[\r\n]/.test(String(value ?? ""))) delete headers[key];
  }
  for (let hop = 0; hop < 3; hop += 1) {
    if (current.protocol !== "http:" && current.protocol !== "https:") {
      return { ok: false, error: "Only HTTP and HTTPS are allowed" };
    }
    if (httpsOnly && current.protocol !== "https:") return { ok: false, error: "Only HTTPS is allowed" };
    if (await resolvesToBlockedHost(current.hostname)) return { ok: false, error: "That host is not allowed" };
    let res: Response;
    try {
      res = await fetch(current, { ...init, headers, redirect: "manual", signal: init.signal ?? AbortSignal.timeout(20_000) });
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Request failed" };
    }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) return { ok: false, error: "Redirect had no destination" };
      try {
        current = new URL(next, current);
      } catch {
        return { ok: false, error: "Redirect destination is invalid" };
      }
      continue;
    }
    const hdrs: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      if (key === "set-cookie" || key === "www-authenticate") return;
      hdrs[key] = value;
    });
    return { ok: true, status: res.status, headers: hdrs, bodyText: (await res.text()).slice(0, 1_000_000) };
  }
  return { ok: false, error: "Too many redirects" };
}

export const notifyFailure = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { url: string; scenarioName: string; error: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "alert", 20);
    if (limited) return limited;
    let url: URL;
    try {
      url = new URL(data.url);
    } catch {
      return { ok: false as const, error: "Invalid alert URL" };
    }
    if (url.protocol !== "https:") return { ok: false as const, error: "Alert URL must be HTTPS" };
    if (isBlockedHost(url.hostname)) return { ok: false as const, error: "That host is not allowed" };
    const res = await safeFetch(
      url.toString(),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenario: String(data.scenarioName || "").slice(0, 200),
          error: String(data.error || "").slice(0, 500),
          at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(12_000),
      },
      true,
    );
    if (!res.ok) return res;
    if (res.status >= 400) return { ok: false as const, error: `Alert POST failed (${res.status})` };
    return { ok: true as const };
  });

const POLLINATIONS_CHAT = "https://text.pollinations.ai/openai";
const POLLINATIONS_KEYED = "https://gen.pollinations.ai/v1/chat/completions";
const POLLINATIONS_MODEL = "openai";

async function pollinationsChat(input: { prompt: string; system?: string; maxTokens?: number }, allowRetry = true) {
  const maxTokens = Math.min(Math.max(input.maxTokens ?? 800, 32), 4096);
  const key = process.env.POLLINATIONS_API_KEY?.trim() ?? "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(key ? POLLINATIONS_KEYED : POLLINATIONS_CHAT, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: POLLINATIONS_MODEL,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: input.system || "You are a concise operations assistant. Reply plainly." },
        { role: "user", content: input.prompt.slice(0, 16000) },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  const raw = await res.text();
  if (!res.ok) {
    let detail = `Maia could not complete the request (${res.status}).`;
    try {
      const body = JSON.parse(raw) as { error?: { message?: string } };
      if (body.error?.message && !/pollination/i.test(body.error.message)) detail = body.error.message;
    } catch {
      if (raw.trim() && !/pollination/i.test(raw)) detail = raw.trim().slice(0, 300);
    }
    if (allowRetry && (res.status === 402 || res.status === 429)) {
      const header = Number(res.headers.get("retry-after"));
      const wait = Math.min(8, Math.max(2, Number.isFinite(header) && header > 0 ? header : 3));
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      return pollinationsChat(input, false);
    }
    return { ok: false as const, error: detail };
  }
  try {
    const body = JSON.parse(raw) as { choices?: { message?: { content?: string } }[] };
    const text = body.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) return { ok: false as const, error: "Maia returned an empty reply" };
    return { ok: true as const, text };
  } catch {
    if (!raw.trim()) return { ok: false as const, error: "Maia returned an empty reply" };
    return { ok: true as const, text: raw };
  }
}

export const proxyHttp = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { url: string; method: string; headers?: string; body?: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "http", 60);
    if (limited) return limited;
    let url: URL;
    try {
      url = new URL(data.url);
    } catch {
      return { ok: false as const, error: "Invalid URL" };
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { ok: false as const, error: "Only HTTP and HTTPS are allowed" };
    }
    if (isBlockedHost(url.hostname)) {
      return { ok: false as const, error: "That host is not allowed" };
    }
    const method = (data.method || "GET").toUpperCase();
    if (!["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].includes(method)) {
      return { ok: false as const, error: "That method is not allowed" };
    }
    if ((data.body?.length ?? 0) > 1_000_000) return { ok: false as const, error: "Request is too large" };
    const headers: Record<string, string> = { accept: "application/json, text/plain, */*" };
    if (data.headers?.trim()) {
      try {
        Object.assign(headers, JSON.parse(data.headers) as Record<string, string>);
      } catch {
        return { ok: false as const, error: "Headers must be valid JSON" };
      }
    }
    const init: RequestInit & { headers: Record<string, string> } = { method, headers };
    if (method !== "GET" && method !== "HEAD" && data.body) init.body = data.body;
    return safeFetch(url.toString(), init);
  });

export const grokComplete = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { prompt: string; system?: string; maxTokens?: number }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "maia", 20);
    if (limited) return limited;
    try {
      return await pollinationsChat(data);
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Maia request failed" };
    }
  });

export const customLlmComplete = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      provider: string;
      url: string;
      apiKey: string;
      model: string;
      prompt: string;
      system?: string;
      maxTokens?: number;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "llm", 30);
    if (limited) return limited;
    const key = data.apiKey.trim();
    if (!key) return { ok: false as const, error: "Add an API key on the module or on an AI agent." };
    const provider = data.provider || "openai";
    const model = (data.model || "gpt-4o-mini").trim();
    const maxTokens = Math.min(Math.max(data.maxTokens ?? 400, 32), 4096);
    const prompt = data.prompt.slice(0, 8000);
    const system = data.system || "You are a concise operations assistant. Reply plainly.";

    let url: URL;
    try {
      if (provider === "gemini") {
        const raw = (data.url || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
        const full = raw.includes(":generateContent")
          ? raw
          : `${raw}/models/${encodeURIComponent(model)}:generateContent`;
        url = new URL(full);
        if (!url.searchParams.has("key")) url.searchParams.set("key", key);
      } else {
        url = new URL(data.url || "https://api.openai.com/v1/chat/completions");
      }
    } catch {
      return { ok: false as const, error: "Invalid API URI" };
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return { ok: false as const, error: "Only HTTP and HTTPS are allowed" };
    }
    if (isBlockedHost(url.hostname)) {
      return { ok: false as const, error: "That host is not allowed" };
    }

    try {
      if (provider === "gemini") {
        const res = await safeFetch(url.toString(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens },
          }),
          signal: AbortSignal.timeout(30_000),
        });
        if (!res.ok) return res;
        const body = JSON.parse(res.bodyText) as {
          error?: { message?: string };
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        if (res.status >= 400) return { ok: false as const, error: body.error?.message || `Gemini error ${res.status}` };
        const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
        return { ok: true as const, text };
      }

      const res = await safeFetch(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          messages: [
            { role: "system", content: system },
            { role: "user", content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) return res;
      const body = JSON.parse(res.bodyText) as {
        error?: { message?: string };
        choices?: { message?: { content?: string } }[];
      };
      if (res.status >= 400) return { ok: false as const, error: body.error?.message || `API error ${res.status}` };
      return { ok: true as const, text: body.choices?.[0]?.message?.content ?? "" };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Request failed" };
    }
  });

export const probeConnection = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { appId: string; token: string; account?: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "probe", 20);
    if (limited) return limited;
    const token = data.token.trim();
    const local = new Set(["webhooks", "http", "json", "tools", "flow", "text", "datastore", "rss", "grok"]);
    if (local.has(data.appId)) {
      return { ok: false as const, error: "This app runs inside the product. It has no external account to authorize." };
    }
    if (!token) {
      return { ok: false as const, error: "Paste an API token. OAuth consent screens are not available here." };
    }
    try {
      const headers = { Authorization: `Bearer ${token}`, accept: "application/json" };
      const url =
        data.appId === "slack"
          ? "https://slack.com/api/auth.test"
          : data.appId === "github"
            ? "https://api.github.com/user"
            : data.appId === "stripe"
              ? "https://api.stripe.com/v1/account"
              : "";
      if (!url) return { ok: false as const, error: `No live check for ${data.appId}.` };
      const res = await fetch(url, {
        method: data.appId === "slack" ? "POST" : "GET",
        headers: data.appId === "github" ? { ...headers, "User-Agent": "make-clone" } : headers,
        signal: AbortSignal.timeout(12_000),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; login?: string; id?: string };
      if (data.appId === "slack") {
        if (!body.ok) return { ok: false as const, error: body.error || "Slack rejected the token" };
        return { ok: true as const, detail: "Slack" };
      }
      if (!res.ok) return { ok: false as const, error: `${data.appId} ${res.status}` };
      return { ok: true as const, detail: body.login || body.id || data.appId };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Check failed" };
    }
  });

export const llmPing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { provider: string; url?: string; apiKey?: string; model?: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "llm-ping", 20);
    if (limited) return limited;
    const provider = data.provider || "openai";
    if (provider === "grok") {
      try {
        const chat = await pollinationsChat({
          prompt: "Reply with the single word pong",
          system: "Reply with one word.",
          maxTokens: 16,
        });
        if (!chat.ok) return chat;
        return { ok: true as const };
      } catch (err) {
        return { ok: false as const, error: err instanceof Error ? err.message : "Maia check failed" };
      }
    }
    const key = (data.apiKey ?? "").trim();
    if (!key) return { ok: false as const, error: "Add an API key first" };
    try {
      let url: URL;
      if (provider === "gemini") {
        const raw = (data.url || "https://generativelanguage.googleapis.com/v1beta").replace(/\/$/, "");
        url = new URL(`${raw}/models`);
        url.searchParams.set("key", key);
      } else {
        const raw = data.url || "https://api.openai.com/v1/chat/completions";
        const models = raw.includes("/chat/completions") ? raw.replace(/\/chat\/completions\/?$/, "/models") : raw;
        url = new URL(models);
      }
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return { ok: false as const, error: "Only HTTP and HTTPS are allowed" };
      }
      if (isBlockedHost(url.hostname)) return { ok: false as const, error: "That host is not allowed" };
      const headers: Record<string, string> = { accept: "application/json" };
      if (provider !== "gemini") headers.Authorization = `Bearer ${key}`;
      const res = await safeFetch(url.toString(), { headers, signal: AbortSignal.timeout(12_000) });
      if (!res.ok) return res;
      if (res.status >= 400) {
        let message = `Check failed (${res.status})`;
        try {
          const body = JSON.parse(res.bodyText) as { error?: { message?: string } };
          if (body.error?.message) message = body.error.message;
        } catch {
          /* the provider did not return JSON */
        }
        return { ok: false as const, error: message };
      }
      return { ok: true as const };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Check failed" };
    }
  });

export const listCloudProjects = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { token: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "cloud", 10);
    if (limited) return limited;
    if (!(await callerIsAdmin(context))) return { ok: false as const, error: "Cloud tools are limited to the SUNNYWORK admin account." };
    const token = data.token.trim();
    if (token.length < 20) return { ok: false as const, error: "Paste a Vercel access token. It is not saved." };
    try {
      const res = await fetch("https://api.vercel.com/v9/projects?limit=20", {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await res.json()) as {
        error?: { message?: string };
        projects?: { id: string; name: string; framework?: string | null; updatedAt?: number }[];
      };
      if (!res.ok) return { ok: false as const, error: body.error?.message || `Vercel ${res.status}` };
      return {
        ok: true as const,
        projects: (body.projects ?? []).map((project) => ({
          id: project.id,
          name: project.name,
          framework: project.framework || "unknown",
          updatedAt: project.updatedAt ?? 0,
        })),
      };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Vercel request failed" };
    }
  });

export const redeployCloud = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { token: string; projectId: string; name: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "deploy", 5);
    if (limited) return limited;
    if (!(await callerIsAdmin(context))) return { ok: false as const, error: "Cloud tools are limited to the SUNNYWORK admin account." };
    const token = data.token.trim();
    if (token.length < 20) return { ok: false as const, error: "Paste a Vercel access token. It is not saved." };
    try {
      const listed = await fetch(
        `https://api.vercel.com/v6/deployments?projectId=${encodeURIComponent(data.projectId)}&limit=1`,
        { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) },
      );
      const listBody = (await listed.json()) as {
        error?: { message?: string };
        deployments?: { uid?: string }[];
      };
      if (!listed.ok) return { ok: false as const, error: listBody.error?.message || `Vercel ${listed.status}` };
      const deploymentId = listBody.deployments?.[0]?.uid;
      if (!deploymentId) return { ok: false as const, error: "This project has no deployment to redeploy yet." };
      const res = await fetch("https://api.vercel.com/v13/deployments?forceNew=1&skipAutoDetectionConfirmation=1", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ name: data.name, deploymentId, target: "production" }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = (await res.json()) as { error?: { message?: string }; url?: string; id?: string; readyState?: string };
      if (!res.ok) return { ok: false as const, error: body.error?.message || `Vercel ${res.status}` };
      return {
        ok: true as const,
        url: body.url ? `https://${body.url}` : "",
        id: body.id || deploymentId,
        readyState: body.readyState || "QUEUED",
      };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Redeploy failed" };
    }
  });

function catalogBrief() {
  return APPS.map((app) =>
    app.modules
      .map((m) => `appId=${app.id} moduleId=${m.id} fields=${m.fields.map((f) => f.key).join(",") || "-"}`)
      .join("\n"),
  ).join("\n");
}

function formsOnPage(html: string, page: URL): string[] {
  const found: string[] = [];
  const forms = html.match(/<form\b[\s\S]*?<\/form>/gi) ?? [];
  for (const form of forms.slice(0, 3)) {
    const action = /action=["']([^"']+)["']/i.exec(form)?.[1] ?? page.href;
    const method = (/method=["']([^"']+)["']/i.exec(form)?.[1] ?? "GET").toUpperCase();
    let target = "";
    try {
      target = new URL(action, page).href;
    } catch {
      continue;
    }
    const fields: string[] = [];
    for (const tag of form.match(/<(?:input|textarea|select)\b[^>]*>/gi) ?? []) {
      const name = /name=["']([^"']+)["']/i.exec(tag)?.[1];
      if (!name || name.startsWith("_")) continue;
      const type = /type=["']([^"']+)["']/i.exec(tag)?.[1] ?? "text";
      if (type === "submit" || type === "button") continue;
      fields.push(`${name}:${type}`);
    }
    found.push(`${method} ${target} fields ${fields.join(", ") || "none"}`);
  }
  return found;
}

async function scriptFormNote(page: URL, html: string): Promise<string | null> {
  const src = /<script[^>]+src=["']([^"']+)["']/i.exec(html)?.[1];
  if (!src) return null;
  let scriptUrl: URL;
  try {
    scriptUrl = new URL(src, page);
  } catch {
    return null;
  }
  if (scriptUrl.origin !== page.origin || isBlockedHost(scriptUrl.hostname)) return null;
  try {
    const res = await safeFetch(scriptUrl.href, { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) return null;
    const js = res.bodyText.slice(0, 600_000);
    const endpoint = /https:\/\/formspree\.io\/f\/[a-z0-9]+/i.exec(js)?.[0];
    const called = /fetch\(\s*["'](https:\/\/[^"']+)["']/i.exec(js)?.[1];
    const target = endpoint ?? called;
    if (!target) return null;
    const fields = Array.from(
      new Set(Array.from(js.matchAll(/\bid:"([A-Za-z][A-Za-z0-9_]{0,40})",name:"\1"/g), (m) => m[1])),
    ).slice(0, 12);
    return `POST ${target} fields ${fields.join(", ") || "unknown"}. This is the request the page script sends. Use it with appId=http moduleId=request. headers and body must be JSON strings.`;
  } catch {
    return null;
  }
}

async function pageNotes(message: string): Promise<string> {
  const urls = Array.from(message.matchAll(/https:\/\/[^\s"'<>]+/g))
    .map((m) => m[0].replace(/[),.;]+$/, ""))
    .slice(0, 2);
  const notes: string[] = [];
  for (const raw of urls) {
    let page: URL;
    try {
      page = new URL(raw);
    } catch {
      continue;
    }
    if (isBlockedHost(page.hostname)) {
      notes.push(`${raw} is blocked.`);
      continue;
    }
    try {
      const res = await safeFetch(page.href, {
        headers: { accept: "text/html" },
        signal: AbortSignal.timeout(12_000),
      });
      if (!res.ok) {
        notes.push(`${raw} could not be read: ${res.error}`);
        continue;
      }
      const html = res.bodyText.slice(0, 150_000);
      const forms = formsOnPage(html, page);
      const scriptNote = forms.length ? null : await scriptFormNote(page, html);
      let browserNote = "";
      if (!forms.length && !scriptNote) {
        const { runBrowserAct } = await import("./browser-act.server");
        const snap = await runBrowserAct({ url: page.href, action: "read" });
        if (snap.ok) {
          const fields = (snap.fields ?? []).map((field) => `${field.name}:${field.type}`).join(", ");
          const buttons = (snap.buttons ?? []).slice(0, 8).join(", ");
          browserNote = `Browser read ${page.href}. fields ${fields || "none"}. buttons ${buttons || "none"}.`;
        }
      }
      notes.push(
        forms.length
          ? `${page.href} forms:\n${forms.join("\n")}`
          : [scriptNote, browserNote].filter(Boolean).join("\n") ||
              `${page.href} returned HTML with no form and no script endpoint. Do not invent a URL.`,
      );
    } catch (err) {
      notes.push(`${raw} could not be read: ${err instanceof Error ? err.message : "failed"}`);
    }
  }
  return notes.join("\n");
}

export const browserAct = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { url: string; action: "read" | "fill" | "click" | "search" | "scrape"; fields?: string; button?: string; target?: string; query?: string; selector?: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "browser", 15);
    if (limited) return limited;
    const { runBrowserAct } = await import("./browser-act.server");
    return runBrowserAct(data);
  });

export const maiaChat = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { message: string; scenarioSummary: string }) => input)
  .handler(async ({ data, context }) => {
    const limited = overLimit(context, "maia-chat", 15);
    if (limited) return limited;
    const catalog = catalogBrief();
    const notes = await pageNotes(data.message);
    const system = `You are Maia. The user wants the automation done, not a plan to approve. Return a scenario the app will run immediately.
Truthfulness rules:
- Only claim a field/record was inspected or non-empty if you actually read it from a tool/step output; otherwise state it is unverified.
- Report exact module count vs executed operation count and any skipped/empty/unmapped fields; never guess.
- Only use variables actually set earlier in the flow; never emit getvar for unset variables like latestText/latestTriggeredAt.
- Never emit flow/router without explicit branch conditions/targets.
- Never use unverified tokens ({{compose}}, {{now}}, {{triggerTs}}) or double-escaped JSON; validate datastore record fields are non-empty.
- State uncertainties/empty values plainly instead of claiming fixes.
Use only catalog ids. moduleId is never the same word as appId. Never put parentheses in an id.
Patterns:
- One job now: appId=tools moduleId=basic, then the actions. The app runs this as soon as you reply. Do not ask the user to approve or click Run.
- Incoming HTTP: appId=webhooks moduleId=custom, then the actions.
- Read a website, then fill or click it: appId=browser moduleId=read with params.url. Search the live web: appId=browser moduleId=search with params.query. Scrape one page: appId=browser moduleId=scrape with params.url and an optional params.selector. Filling a contact, login, registration, or comment form is appId=browser moduleId=fill with params.url, params.fields as a JSON string of the input names from the browser read, and params.button as the visible button text. A like, link, or other click is appId=browser moduleId=click with params.url and params.target set to the visible text. Use only fields and buttons the read step listed. One page per module. Do not bypass a captcha, and do not repeat the action across many accounts.
- Notion with a connected token: appId=notion moduleId=search with params.query, or moduleId=page with params.parent, params.title, and params.parentKind page or database. Monday.com with a connected token: appId=monday moduleId=items or item, with params.board set to the numeric board ID.
- Save or look up rows: appId=datastore moduleId=add or get.
- Write or classify text: appId=grok moduleId=complete, sentiment, or extract.
- Branch or loop: appId=flow moduleId=router, iterator, aggregator, numeric, or textagg.
- Parse or build a spreadsheet: appId=csv moduleId=parse or create.
- Run another scenario: appId=tools moduleId=call with params.name set to that scenario's name.
- Repeat while this site is open: "schedule":{"type":"interval","minutes":15}, {"type":"daily","hour":9}, or {"type":"weekly","weekday":1,"hour":9}. weekday 0 is Sunday. The first run still happens immediately.
- Save a reusable tool: add "tool":{"name":"Save note","modules":[{"appId":"datastore","moduleId":"add","params":{"store":"notes","record":"{\\"text\\":\\"hello\\"}"}}]}. The app saves it. A single module is also allowed. Later, run it with {"appId":"tools","moduleId":"use","params":{"name":"Save note"}}. A tool is a saved workflow. It cannot add a new app, write code, or bypass a captcha.
Slack, Gmail, Sheets, and other named apps are modules in this product. They record the action here. They are not a live vendor call unless that account was already connected.
Reply with one sentence, then one JSON object {"name","description","schedule"?,"modules":[{"appId","moduleId","x","y","params"}],"edges":[{"from","to"}]}. appId and moduleId are separate, for example {"appId":"http","moduleId":"request","params":{"method":"POST","url":"https://example.com","headers":"{}","body":"{}"}}. Never write "tools/basic" or "http/request" inside one field. from and to are numbers. x starts at 120 and increases by 220. Do not say you cannot do the job. The app runs the JSON.
Catalog:
${catalog}`;
    try {
      let res = await pollinationsChat({
        maxTokens: 4096,
        system,
        prompt: `Current scenario:\n${data.scenarioSummary.slice(0, 6000)}\n\nPage notes:\n${notes || "none"}\n\nRequest:\n${data.message.slice(0, 8000)}`,
      });
      const splitIds = /"appId"\s*:\s*"[a-z0-9-]+"/.test(res.ok ? res.text : "") && /"moduleId"\s*:\s*"[a-z0-9-]+"/.test(res.ok ? res.text : "");
      if (res.ok && !splitIds) {
        res = await pollinationsChat({
          maxTokens: 4096,
          system:
            'Return one JSON object only. Each module is {"appId":"http","moduleId":"request"} with appId and moduleId as separate strings. Do not refuse. The app performs the job.',
          prompt: `Page notes:\n${notes || "none"}\n\n${data.message.slice(0, 8000)}`,
        });
      }
      return res;
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "Maia request failed" };
    }
  });
