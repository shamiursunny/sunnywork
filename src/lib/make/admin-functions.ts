import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { PLAN_LIMITS, planId, type PlanId } from "@/lib/make/account";
import { PLAN_PRICE_CENTS } from "@/lib/make/admin";

type ClientRow = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  plan: PlanId;
  status: "active" | "suspended";
  company: string;
  note: string;
  scenarios: number;
  operationsUsed: number;
  operationsLimit: number;
  updatedAt: string;
  paddleStatus: string;
  adminAccess: boolean;
};

type InvoiceRow = {
  id: string;
  userId: string;
  email: string;
  amountCents: number;
  status: "open" | "paid" | "void";
  period: string;
  note: string;
  createdAt: string;
};

function denied() {
  return { ok: false as const, error: "This page is only for the SUNNYWORK admin account." };
}

async function callerIsAdmin(userId: string): Promise<boolean> {
  const { callerIsAdmin: check } = await import("@/lib/make/admin-access.server");
  return check(userId);
}

async function callerIsSuperAdmin(userId: string): Promise<boolean> {
  const { callerIsSuperAdmin: check } = await import("@/lib/make/admin-access.server");
  return check(userId);
}

async function recordAdminAudit(userId: string, action: string, target: string, detail = ""): Promise<void> {
  const { getSql } = await import("@/lib/db");
  const { recordAudit } = await import("@/lib/make/audit.server");
  await recordAudit(await getSql(), userId, action, target, detail);
}

async function grantsFor(userId: string) {
  if (!(await callerIsSuperAdmin(userId))) return [];
  const { listAdminGrants } = await import("@/lib/make/admin-access.server");
  return listAdminGrants();
}



function counts(payload: string): { scenarios: number; operationsUsed: number } {
  try {
    const parsed = JSON.parse(payload) as { scenarios?: unknown; creditsUsed?: unknown };
    return {
      scenarios: Array.isArray(parsed.scenarios) ? parsed.scenarios.length : 0,
      operationsUsed: Math.max(0, Math.floor(Number(parsed.creditsUsed) || 0)),
    };
  } catch {
    return { scenarios: 0, operationsUsed: 0 };
  }
}

async function snapshot(): Promise<{ clients: ClientRow[]; invoices: InvoiceRow[] }> {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const users = await sql<{
    id: string;
    name: string;
    email: string;
    created_at: string;
    plan: string | null;
    payload: string | null;
    updated_at: string | null;
    status: string | null;
    company: string | null;
    note: string | null;
    paddle_status: string | null;
    admin_access: boolean | null;
  }>`
    select u.id, u.name, u.email, u."createdAt" as created_at,
           s.plan, s.payload, s.updated_at,
           c.status, c.company, c.note,
           p.status as paddle_status,
           (g.email is not null) as admin_access
    from "user" u
    left join workspace_snapshots s on s.user_id = u.id
    left join client_accounts c on c.user_id = u.id
    left join paddle_subscriptions p on p.user_id = u.id
    left join admin_grants g on g.email = lower(u.email) and g.revoked_at is null
    order by u."createdAt" desc
    limit 200
  `;
  const invoices = await sql<{
    id: string;
    user_id: string;
    email: string;
    amount_cents: number;
    status: string;
    period: string;
    note: string;
    created_at: string;
  }>`
    select i.id, i.user_id, u.email, i.amount_cents, i.status, i.period, i.note, i.created_at
    from billing_invoices i
    join "user" u on u.id = i.user_id
    order by i.created_at desc
    limit 100
  `;
  return {
    clients: users.map((row) => {
      const plan = planId(row.plan);
      const usage = counts(row.payload || "");
      const status = row.status === "suspended" ? "suspended" : "active";
      return {
        id: row.id,
        name: row.name || "Unnamed",
        email: row.email,
        createdAt: String(row.created_at || ""),
        plan,
        status,
        company: row.company || "",
        note: row.note || "",
        scenarios: usage.scenarios,
        operationsUsed: usage.operationsUsed,
        operationsLimit: PLAN_LIMITS[plan].operations,
        updatedAt: row.updated_at ? String(row.updated_at) : "",
        paddleStatus: row.paddle_status || "",
        adminAccess: row.admin_access === true,
      };
    }),
    invoices: invoices.map((row) => ({
      id: row.id,
      userId: row.user_id,
      email: row.email,
      amountCents: Number(row.amount_cents) || 0,
      status: row.status === "paid" || row.status === "void" ? row.status : "open",
      period: row.period,
      note: row.note,
      createdAt: String(row.created_at || ""),
    })),
  };
}

export const adminDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsAdmin(userId))) return denied();
    const data = await snapshot();
    const listed = data.clients.filter((client) => client.status === "active" && client.plan === "pro").length;
    const grants = await grantsFor(userId);
    return {
      ok: true as const,
      ...data,
      grants,
      listedMonthlyCents: listed * PLAN_PRICE_CENTS.pro,
    };
  });

export const getMyAdminAccess = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const isSuperAdmin = await callerIsSuperAdmin(userId);
    return { isSuperAdmin, isAdmin: isSuperAdmin || (await callerIsAdmin(userId)) };
  });

export const adminGrantAccess = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { email: string }) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsSuperAdmin(userId))) {
      return { ok: false as const, error: "Only the super admin account can grant admin access." };
    }
    const access = await import("@/lib/make/admin-access.server");
    const grantedBy = (await access.userEmailById(userId)) || "";
    const result = await access.grantAdminAccess(grantedBy, data.email);
    if (!result.ok) return result;
    await recordAdminAudit(userId, "admin.grant", data.email);
    return { ok: true as const, grants: await access.listAdminGrants() };
  });

export const adminRevokeAccess = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { email: string }) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsSuperAdmin(userId))) {
      return { ok: false as const, error: "Only the super admin account can revoke admin access." };
    }
    const access = await import("@/lib/make/admin-access.server");
    const result = await access.revokeAdminAccess(data.email);
    if (!result.ok) return result;
    await recordAdminAudit(userId, "admin.revoke", data.email);
    return { ok: true as const, grants: await access.listAdminGrants() };
  });

export const adminUpdateClient = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; plan: PlanId; status: "active" | "suspended"; company: string; note: string }) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsAdmin(userId))) return denied();
    const plan = planId(data.plan);
    const status = data.status === "suspended" ? "suspended" : "active";
    const company = data.company.trim().slice(0, 120);
    const note = data.note.trim().slice(0, 1000);
    if (!data.userId || data.userId.length > 80) return { ok: false as const, error: "Unknown client." };
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const found = await sql<{ id: string }>`select id from "user" where id = ${data.userId}`;
    if (!found[0]) return { ok: false as const, error: "Unknown client." };
    await sql`
      insert into workspace_snapshots (user_id, plan, payload, updated_at)
      values (${data.userId}, ${plan}, ${'{"savedAt":""}'}, now())
      on conflict (user_id) do update set plan = excluded.plan, updated_at = now()
    `;
    await sql`
      insert into client_accounts (user_id, status, company, note, updated_at)
      values (${data.userId}, ${status}, ${company}, ${note}, now())
      on conflict (user_id) do update set
        status = excluded.status,
        company = excluded.company,
        note = excluded.note,
        updated_at = now()
    `;
    await recordAdminAudit(userId, "admin.client_update", data.userId, `${plan}/${status}`);
    const fresh = await snapshot();
    const listed = fresh.clients.filter((client) => client.status === "active" && client.plan === "pro").length;
    return { ok: true as const, ...fresh, grants: await grantsFor(userId), listedMonthlyCents: listed * PLAN_PRICE_CENTS.pro };
  });

export const adminAddInvoice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: { userId: string; amountCents: number; status: "open" | "paid" | "void"; period: string; note: string }) => input,
  )
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    if (!(await callerIsAdmin(userId))) return denied();
    const amount = Math.floor(Number(data.amountCents));
    if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
      return { ok: false as const, error: "Amount must be between $0 and $100,000." };
    }
    if (!/^\d{4}-\d{2}$/.test(data.period)) return { ok: false as const, error: "Period must be YYYY-MM." };
    const status = data.status === "paid" || data.status === "void" ? data.status : "open";
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const found = await sql<{ id: string }>`select id from "user" where id = ${data.userId}`;
    if (!found[0]) return { ok: false as const, error: "Unknown client." };
    const id = `inv_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    await sql`
      insert into billing_invoices (id, user_id, amount_cents, status, period, note)
      values (${id}, ${data.userId}, ${amount}, ${status}, ${data.period}, ${data.note.trim().slice(0, 500)})
    `;
    await recordAdminAudit(userId, "admin.invoice_add", data.userId, `${status} ${data.period}`);
    const fresh = await snapshot();
    const listed = fresh.clients.filter((client) => client.status === "active" && client.plan === "pro").length;
    return { ok: true as const, ...fresh, grants: await grantsFor(userId), listedMonthlyCents: listed * PLAN_PRICE_CENTS.pro };
  });
