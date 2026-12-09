import { createHmac, timingSafeEqual } from "node:crypto";

/** Reject signed events older than this. Five minutes covers a slow delivery without accepting a stale replay. */
const MAX_SKEW_SECONDS = 300;

export type PaddlePlan = "pro" | "core";

export type PaddleEvent = {
  event_type?: string;
  data?: {
    id?: string;
    status?: string;
    customer_id?: string;
    subscription_id?: string | null;
    custom_data?: { userId?: string; user_id?: string } | null;
    items?: { price?: { id?: string } | null }[] | null;
  } | null;
};

export function paddleIsSandbox(env: { mode?: string; token?: string; apiKey?: string }): boolean {
  const mode = (env.mode || "").trim().toLowerCase();
  if (mode === "live" || mode === "production") return false;
  if (mode === "sandbox" || mode === "test") return true;
  if ((env.token || "").startsWith("live_")) return false;
  if ((env.token || "").startsWith("test_") || (env.apiKey || "").includes("_sdbx")) return true;
  return true;
}

export function paddleSignaturesMatch(rawBody: string, header: string, secret: string, nowSec = Date.now() / 1000): boolean {
  if (!rawBody || !header || !secret) return false;
  let ts = "";
  const signatures: string[] = [];
  for (const piece of header.split(";")) {
    const splitAt = piece.indexOf("=");
    if (splitAt <= 0) continue;
    const key = piece.slice(0, splitAt).trim();
    const value = piece.slice(splitAt + 1).trim();
    if (key === "ts" && !ts) ts = value;
    if (key === "h1" && value) signatures.push(value);
  }
  if (!/^\d{10,13}$/.test(ts) || signatures.length === 0) return false;
  const stamp = Number(ts);
  if (!Number.isFinite(stamp) || Math.abs(nowSec - stamp) > MAX_SKEW_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${ts}:${rawBody}`).digest("hex");
  const expectedBuf = Buffer.from(expected);
  return signatures.some((signature) => {
    const got = Buffer.from(signature);
    return got.length === expectedBuf.length && timingSafeEqual(got, expectedBuf);
  });
}

export function paddleUserId(event: PaddleEvent): string {
  const custom = event.data?.custom_data;
  const id = custom?.userId || custom?.user_id || "";
  return id.trim().slice(0, 80);
}

export type PaddleSettingsInput = {
  enabled: boolean;
  environment: "sandbox" | "live";
  clientToken: string;
  priceId: string;
  webhookSecret: string;
  apiKey: string;
};

/** Plain-language problems that block turning payments on. Empty means the form can be activated. */
export function paddleSettingsProblems(input: PaddleSettingsInput): string[] {
  if (!input.enabled) return [];
  const problems: string[] = [];
  if (!input.clientToken) problems.push("Paste the client-side token from Paddle.");
  else if (input.environment === "sandbox" && !input.clientToken.startsWith("test_")) {
    problems.push("Sandbox needs a client-side token that starts with test_.");
  } else if (input.environment === "live" && !input.clientToken.startsWith("live_")) {
    problems.push("Live needs a client-side token that starts with live_.");
  }
  if (!input.priceId.startsWith("pri_")) problems.push("The Pro price ID should start with pri_.");
  if (input.webhookSecret.trim().length < 10) problems.push("Paste the notification secret from Paddle.");
  if (input.apiKey.trim().length < 20) problems.push("Paste the API key from Paddle. Manage billing needs it.");
  return problems;
}

export function planFromPaddleEvent(event: PaddleEvent, priceId: string): PaddlePlan | null {
  const type = event.event_type || "";
  const data = event.data;
  if (!data) return null;
  const status = (data.status || "").toLowerCase();
  const prices = (data.items ?? []).map((item) => item?.price?.id || "").filter(Boolean);
  if (type.startsWith("subscription.")) {
    if (["canceled", "paused"].includes(status) && (prices.length === 0 || prices.includes(priceId))) return "core";
    if (["active", "trialing", "past_due"].includes(status) && prices.includes(priceId)) return "pro";
    return null;
  }
  if (type === "transaction.completed" && (status === "completed" || status === "paid" || status === "billed") && prices.includes(priceId)) {
    return "pro";
  }
  return null;
}
