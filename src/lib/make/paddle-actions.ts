import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { PaddleSettingsInput } from "@/lib/make/paddle";

export const paddleCheckoutConfig = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { loadPaddleConfig } = await import("./paddle.server");
    const cfg = await loadPaddleConfig();
    const ready = cfg.enabled && Boolean(cfg.token && cfg.priceId && cfg.webhookSecret);
    const message = !cfg.enabled
      ? "Payments are turned off. An admin can turn them on under Admin, then Payments."
      : !cfg.token || !cfg.priceId || !cfg.webhookSecret
        ? "Paddle is not finished yet. An admin still needs the token, the Pro price, and the notification secret."
        : "";
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const users = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
    const billing = await sql<{ status: string; customer_id: string }>`
      select status, customer_id from paddle_subscriptions where user_id = ${userId}
    `;
    return {
      ok: true as const,
      configured: ready,
      message,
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
    const { loadPaddleConfig } = await import("./paddle.server");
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

export const adminPaymentSettings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { callerIsAdmin, denied, storedPayment, webhookUrl, presentPayment } = await import("./paddle.server");
    if (!(await callerIsAdmin(userId))) return denied;
    return presentPayment(await storedPayment(), await webhookUrl());
  });

export const adminSavePayment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: PaddleSettingsInput) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    const { callerIsAdmin, denied, mergePayment, webhookUrl, presentPayment } = await import("./paddle.server");
    if (!(await callerIsAdmin(userId))) return denied;
    const merged = await mergePayment(data);
    const { paddleSettingsProblems } = await import("./paddle");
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
    const { callerIsAdmin, denied, mergePayment } = await import("./paddle.server");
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
