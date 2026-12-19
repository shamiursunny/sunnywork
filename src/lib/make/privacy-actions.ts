import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

const REQUEST_TYPES = [
  "access",
  "export",
  "rectification",
  "erasure",
  "restriction",
  "objection",
  "other",
] as const;

export type PrivacyRequestType = (typeof REQUEST_TYPES)[number];

export const submitPrivacyRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { requestType: string; message?: string }) => {
    if (!input || !REQUEST_TYPES.includes(input.requestType as PrivacyRequestType)) {
      throw new Error("Choose a valid privacy request type.");
    }
    const message = typeof input.message === "string" ? input.message.trim() : "";
    if (message.length > 2000) throw new Error("Additional details must be 2,000 characters or fewer.");
    return { requestType: input.requestType as PrivacyRequestType, message };
  })
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();

    // Basic abuse control: no more than five open requests per account.
    const open = await sql<{ count: string }>`
      select count(*)::text as count
      from privacy_requests
      where user_id = ${userId} and status in ('pending', 'in_review')
    `;
    if (Number(open[0]?.count ?? 0) >= 5) {
      return { ok: false as const, error: "You already have five open privacy requests. Please wait for one to be reviewed." };
    }

    const id = `pr_${randomUUID()}`;
    await sql`
      insert into privacy_requests (id, user_id, request_type, message)
      values (${id}, ${userId}, ${data.requestType}, ${data.message})
    `;
    const { recordAudit } = await import("./audit.server");
    await recordAudit(sql, userId, "privacy.request_submitted", id, data.requestType);
    return { ok: true as const, requestId: id };
  });

export const listMyPrivacyRequests = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{
      id: string;
      request_type: PrivacyRequestType;
      status: string;
      created_at: string;
      updated_at: string;
    }>`
      select id, request_type, status, created_at, updated_at
      from privacy_requests
      where user_id = ${userId}
      order by created_at desc
      limit 20
    `;
    return {
      ok: true as const,
      requests: rows.map((row) => ({
        id: row.id,
        requestType: row.request_type,
        status: row.status,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      })),
    };
  });


export type PrivacyRequestStatus = "pending" | "in_review" | "fulfilled" | "declined" | "cancelled";

const REVIEW_STATUSES = ["in_review", "fulfilled", "declined"] as const;

export const adminListPrivacyRequests = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { callerIsAdmin } = await import("./admin-access.server");
    if (!(await callerIsAdmin(userId))) {
      return { ok: false as const, error: "Admin access required.", requests: [] };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{
      id: string;
      user_id: string;
      email: string;
      request_type: PrivacyRequestType;
      message: string;
      status: PrivacyRequestStatus;
      created_at: string;
      updated_at: string;
      reviewed_at: string | null;
    }>`
      select pr.id, pr.user_id, u.email, pr.request_type, pr.message, pr.status,
             pr.created_at, pr.updated_at, pr.reviewed_at
      from privacy_requests pr
      join "user" u on u.id = pr.user_id
      order by
        case pr.status when 'pending' then 0 when 'in_review' then 1 else 2 end,
        pr.created_at desc
      limit 100
    `;
    return {
      ok: true as const,
      requests: rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        email: row.email,
        requestType: row.request_type,
        message: row.message,
        status: row.status,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
      })),
    };
  });

export const adminUpdatePrivacyRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { requestId: string; status: string }) => {
    if (!input || typeof input.requestId !== "string" || !/^pr_[0-9a-f-]{36}$/i.test(input.requestId)) {
      throw new Error("Choose a valid privacy request.");
    }
    if (!REVIEW_STATUSES.includes(input.status as (typeof REVIEW_STATUSES)[number])) {
      throw new Error("Choose a valid review status.");
    }
    return { requestId: input.requestId, status: input.status as (typeof REVIEW_STATUSES)[number] };
  })
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    const { callerIsAdmin } = await import("./admin-access.server");
    if (!(await callerIsAdmin(userId))) {
      return { ok: false as const, error: "Admin access required." };
    }
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update privacy_requests
      set status = ${data.status},
          reviewed_by = ${userId},
          reviewed_at = now(),
          updated_at = now()
      where id = ${data.requestId}
      returning id
    `;
    if (!updated[0]) return { ok: false as const, error: "Privacy request not found." };
    const { recordAudit } = await import("./audit.server");
    await recordAudit(sql, userId, "privacy.request_reviewed", data.requestId, data.status);
    return { ok: true as const };
  });
