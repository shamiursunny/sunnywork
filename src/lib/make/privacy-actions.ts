import { randomUUID } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import {
  validatePrivacyRequestInput,
  validatePrivacyReviewInput,
  type PrivacyRequestStatus,
  type PrivacyRequestType,
} from "./privacy-policy";

export type { PrivacyRequestStatus, PrivacyRequestType } from "./privacy-policy";

export const submitPrivacyRequest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => validatePrivacyRequestInput(input))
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
  .validator((input: unknown) => validatePrivacyReviewInput(input))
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
        and status in ('pending', 'in_review')
      returning id
    `;
    if (!updated[0]) {
      return {
        ok: false as const,
        error: "Privacy request was not found or has already reached a final status.",
      };
    }
    const { recordAudit } = await import("./audit.server");
    await recordAudit(sql, userId, "privacy.request_reviewed", data.requestId, data.status);
    return { ok: true as const };
  });
