import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { PlanId } from "@/lib/make/account";
import { paddleIsSandbox, paddleSettingsProblems, paddleSignaturesMatch, paddleUserId, planFromPaddleEvent, type PaddleEvent, type PaddleSettingsInput } from "@/lib/make/paddle";
import { ADMIN_EMAIL } from "@/lib/make/admin";

function env(name: string): string {
  return process.env[name]?.trim() || "";
}

type PaddleConfig = {
  token: string;
  priceId: string;
  webhookSecret: string;
  apiKey: string;
  sandbox: boolean;
  enabled: boolean;
};

function flagOn(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}

export async function loadPaddleConfig(): Promise<PaddleConfig> {
  const fallback = paddleEnv();
  const fallbackReady = Boolean(fallback.token && fallback.priceId && fallback.webhookSecret);
  try {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{
      enabled: boolean;
      environment: string;
      client_token: string;
      price_id: string;
      webhook_secret: string;
      api_key: string;
    }>`select enabled, environment, client_token, price_id, webhook_secret, api_key from payment_settings where id = 'paddle'`;
    const row = rows[0];
    if (!row) return { ...fallback, enabled: fallbackReady };
    const environment = row.environment === "live" ? "live" : "sandbox";
    return {
      token: row.client_token || fallback.token,
      priceId: row.price_id || fallback.priceId,
      webhookSecret: row.webhook_secret || fallback.webhookSecret,
      apiKey: row.api_key || fallback.apiKey,
      sandbox: environment === "sandbox",
      enabled: flagOn(row.enabled),
    };
  } catch {
    return { ...fallback, enabled: fallbackReady };
  }
}

export function checkoutReady(cfg: PaddleConfig): boolean {
  return cfg.enabled && Boolean(cfg.token && cfg.priceId && cfg.webhookSecret);
}

export function checkoutMessage(cfg: PaddleConfig): string {
  if (!cfg.enabled) return "Payments are turned off. An admin can turn them on under Admin, then Payments.";
  if (!cfg.token || !cfg.priceId || !cfg.webhookSecret) {
    return "Paddle is not finished yet. An admin still needs the token, the Pro price, and the notification secret.";
  }
  return "";
}

function paddleEnv() {
  const token = env("VITE_PADDLE_CLIENT_TOKEN") || env("PADDLE_CLIENT_TOKEN");
  const priceId = env("PADDLE_PRICE_PRO");
  const webhookSecret = env("PADDLE_WEBHOOK_SECRET");
  const apiKey = env("PADDLE_API_KEY");
  const sandbox = paddleIsSandbox({ mode: env("PADDLE_ENV"), token, apiKey });
  return { token, priceId, webhookSecret, apiKey, sandbox };
}

async function setPlan(userId: string, plan: PlanId) {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const found = await sql<{ id: string }>`select id from "user" where id = ${userId}`;
  if (!found[0]) return false;
  await sql`
    insert into workspace_snapshots (user_id, plan, payload, updated_at)
    values (${userId}, ${plan}, ${'{"savedAt":""}'}, now())
    on conflict (user_id) do update set plan = excluded.plan, updated_at = now()
  `;
  return true;
}

export async function acceptPaddleWebhook(request: Request): Promise<Response> {
  const cfg = await loadPaddleConfig();
  if (!cfg.webhookSecret || !cfg.priceId) {
    return Response.json({ ok: false, error: "Paddle webhook is not configured." }, { status: 503 });
  }
  const raw = await request.text();
  if (raw.length > 1_000_000) {
    return Response.json({ ok: false, error: "Request is too large." }, { status: 413 });
  }
  const header = request.headers.get("paddle-signature") || "";
  if (!paddleSignaturesMatch(raw, header, cfg.webhookSecret)) {
    return Response.json({ ok: false, error: "Invalid signature." }, { status: 400 });
  }
  let event: PaddleEvent;
  try {
    event = JSON.parse(raw) as PaddleEvent;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }
  const nextPlan = planFromPaddleEvent(event, cfg.priceId);
  if (!nextPlan) return Response.json({ ok: true, ignored: true });
  if (!cfg.enabled && nextPlan === "pro") return Response.json({ ok: true, ignored: true });

  const data = event.data;
  const subscriptionId = (data?.subscription_id || (event.event_type?.startsWith("subscription.") ? data?.id : "") || "").slice(0, 80);
  const customerId = (data?.customer_id || "").slice(0, 80);
  const price = (data?.items ?? []).map((item) => item?.price?.id || "").find(Boolean) || "";
  let userId = paddleUserId(event);

  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  if (!userId && (subscriptionId || customerId)) {
    const rows = await sql<{ user_id: string }>`
      select user_id from paddle_subscriptions
      where (${subscriptionId} <> '' and subscription_id = ${subscriptionId})
         or (${customerId} <> '' and customer_id = ${customerId})
      limit 1
    `;
    userId = rows[0]?.user_id || "";
  }
  if (!userId) return Response.json({ ok: true, ignored: true });

  const saved = await setPlan(userId, nextPlan);
  if (!saved) return Response.json({ ok: true, ignored: true });
  await sql`
    insert into paddle_subscriptions (user_id, customer_id, subscription_id, status, price_id, updated_at)
    values (${userId}, ${customerId}, ${subscriptionId}, ${(data?.status || "").slice(0, 40)}, ${price.slice(0, 80)}, now())
    on conflict (user_id) do update set
      customer_id = case when excluded.customer_id = '' then paddle_subscriptions.customer_id else excluded.customer_id end,
      subscription_id = case when excluded.subscription_id = '' then paddle_subscriptions.subscription_id else excluded.subscription_id end,
      status = excluded.status,
      price_id = case when excluded.price_id = '' then paddle_subscriptions.price_id else excluded.price_id end,
      updated_at = now()
  `;
  return Response.json({ ok: true, plan: nextPlan });
}

export const paddleCheckoutConfig = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const cfg = await loadPaddleConfig();
    const ready = checkoutReady(cfg);
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const users = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
    const billing = await sql<{ status: string; customer_id: string }>`
      select status, customer_id from paddle_subscriptions where user_id = ${userId}
    `;
    return {
      ok: true as const,
      configured: ready,
      message: checkoutMessage(cfg),
      webhookConfigured: Boolean(cfg.webhookSecret),
      clientToken: ready ? cfg.token : "",
      priceId: ready ? cfg.priceId : "",
      sandbox: cfg.sandbox,
      userId,
      email: users[0]?.email || "",
      subscriptionStatus: billing[0]?.status || "",
      portalReady: Boolean(cfg.enabled && cfg.apiKey && billing[0]?.customer_id),
    };
  });

export const paddlePortal = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const cfg = await loadPaddleConfig();
    if (!cfg.enabled) return { ok: false as const, error: "Payments are turned off." };
    if (!cfg.apiKey) return { ok: false as const, error: "The Paddle API key is not saved, so Manage billing cannot open." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ customer_id: string; subscription_id: string }>`
      select customer_id, subscription_id from paddle_subscriptions where user_id = ${userId}
    `;
    const customerId = rows[0]?.customer_id || "";
    if (!customerId) return { ok: false as const, error: "No Paddle customer is stored for this account yet." };
    const base = cfg.sandbox ? "https://sandbox-api.paddle.com" : "https://api.paddle.com";
    const body = rows[0]?.subscription_id ? { subscription_ids: [rows[0].subscription_id] } : {};
    const response = await fetch(`${base}/customers/${encodeURIComponent(customerId)}/portal-sessions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return { ok: false as const, error: "Paddle did not open a portal session." };
    const json = (await response.json()) as { data?: { urls?: { general?: { overview?: string } } } };
    const url = json.data?.urls?.general?.overview || "";
    if (!url.startsWith("https://")) return { ok: false as const, error: "Paddle did not return a portal link." };
    return { ok: true as const, url };
  });

function maskSecret(value: string): string {
  if (!value) return "";
  return value.length <= 4 ? "••••" : `••••${value.slice(-4)}`;
}

function keepSecret(next: string, prev: string): string {
  const value = next.trim();
  if (!value || value.startsWith("••••")) return prev;
  return value.slice(0, 500);
}

export async function storedPayment(): Promise<PaddleSettingsInput> {
  const fallback = paddleEnv();
  const fromEnv: PaddleSettingsInput = {
    enabled: Boolean(fallback.token && fallback.priceId && fallback.webhookSecret),
    environment: fallback.sandbox ? "sandbox" : "live",
    clientToken: fallback.token,
    priceId: fallback.priceId,
    webhookSecret: fallback.webhookSecret,
    apiKey: fallback.apiKey,
  };
  try {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{
      enabled: boolean;
      environment: string;
      client_token: string;
      price_id: string;
      webhook_secret: string;
      api_key: string;
    }>`select enabled, environment, client_token, price_id, webhook_secret, api_key from payment_settings where id = 'paddle'`;
    const row = rows[0];
    if (!row) return fromEnv;
    return {
      enabled: flagOn(row.enabled),
      environment: row.environment === "live" ? "live" : "sandbox",
      clientToken: row.client_token || fallback.token,
      priceId: row.price_id || fallback.priceId,
      webhookSecret: row.webhook_secret || fallback.webhookSecret,
      apiKey: row.api_key || fallback.apiKey,
    };
  } catch {
    return fromEnv;
  }
}

function cleanPayment(input: PaddleSettingsInput): PaddleSettingsInput {
  return {
    enabled: input.enabled === true,
    environment: input.environment === "live" ? "live" : "sandbox",
    clientToken: String(input.clientToken || "").slice(0, 500),
    priceId: String(input.priceId || "").trim().slice(0, 80),
    webhookSecret: String(input.webhookSecret || "").slice(0, 500),
    apiKey: String(input.apiKey || "").slice(0, 500),
  };
}

export async function mergePayment(input: PaddleSettingsInput): Promise<PaddleSettingsInput> {
  const stored = await storedPayment();
  const next = cleanPayment(input);
  return {
    enabled: next.enabled,
    environment: next.environment,
    clientToken: keepSecret(next.clientToken, stored.clientToken),
    priceId: keepSecret(next.priceId, stored.priceId),
    webhookSecret: keepSecret(next.webhookSecret, stored.webhookSecret),
    apiKey: keepSecret(next.apiKey, stored.apiKey),
  };
}

export async function webhookUrl(): Promise<string> {
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const request = getRequest();
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
    const proto = request.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    if (!host) return "/api/paddle/webhook";
    return `${proto}://${host}/api/paddle/webhook`;
  } catch {
    return "/api/paddle/webhook";
  }
}

export function presentPayment(form: PaddleSettingsInput, url: string) {
  return {
    ok: true as const,
    enabled: form.enabled,
    environment: form.environment,
    tokenHint: maskSecret(form.clientToken),
    priceId: form.priceId,
    secretHint: maskSecret(form.webhookSecret),
    keyHint: maskSecret(form.apiKey),
    webhookUrl: url,
    gaps: paddleSettingsProblems({ ...form, enabled: true }),
  };
}

export async function callerIsAdmin(userId: string): Promise<boolean> {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
  return (rows[0]?.email || "").trim().toLowerCase() === ADMIN_EMAIL;
}

export const denied = { ok: false as const, error: "This page is only for the SUNNYWORK admin account." };

export const adminPaymentSettings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsAdmin(userId))) return denied;
    return presentPayment(await storedPayment(), await webhookUrl());
  });

export const adminSavePayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PaddleSettingsInput) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsAdmin(userId))) return denied;
    const merged = await mergePayment(data);
    const problems = paddleSettingsProblems(merged);
    if (problems.length) return { ok: false as const, error: problems[0] ?? "Check the payment fields." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    await sql`
      insert into payment_settings (id, enabled, environment, client_token, price_id, webhook_secret, api_key, updated_at)
      values ('paddle', ${merged.enabled}, ${merged.environment}, ${merged.clientToken}, ${merged.priceId}, ${merged.webhookSecret}, ${merged.apiKey}, now())
      on conflict (id) do update set
        enabled = excluded.enabled,
        environment = excluded.environment,
        client_token = excluded.client_token,
        price_id = excluded.price_id,
        webhook_secret = excluded.webhook_secret,
        api_key = excluded.api_key,
        updated_at = now()
    `;
    return presentPayment(merged, await webhookUrl());
  });

export const adminTestPayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PaddleSettingsInput) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsAdmin(userId))) return denied;
    const merged = await mergePayment({ ...data, enabled: true });
    if (!merged.apiKey || merged.apiKey.length < 20) {
      return { ok: false as const, error: "Paste the API key before testing." };
    }
    if (!/^pri_[A-Za-z0-9]+$/.test(merged.priceId)) {
      return { ok: false as const, error: "The Pro price ID should start with pri_." };
    }
    const base = merged.environment === "live" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
    let response: Response;
    try {
      response = await fetch(`${base}/prices/${encodeURIComponent(merged.priceId)}`, {
        headers: { Authorization: `Bearer ${merged.apiKey}` },
        signal: AbortSignal.timeout(8000),
      });
    } catch {
      return { ok: false as const, error: "Could not reach Paddle. Check the connection and try again." };
    }
    let detail = "";
    let status = "";
    try {
      const json = (await response.json()) as { data?: { status?: string }; error?: { detail?: string } };
      status = json.data?.status || "";
      detail = (json.error?.detail || "").slice(0, 180);
    } catch {
      detail = "";
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false as const, error: "Paddle rejected the API key. A sandbox key only works with Sandbox, and a live key only works with Live." };
    }
    if (response.status === 404) return { ok: false as const, error: "Paddle could not find that price in this environment." };
    if (!response.ok) return { ok: false as const, error: detail || "Paddle did not accept those details." };
    const where = merged.environment === "live" ? "live" : "sandbox";
    return { ok: true as const, message: `Connected. Paddle ${where} recognizes this price${status ? ` (${status})` : ""}.` };
  });


