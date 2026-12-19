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
      message: string;
      created_at: string;
      updated_at: string;
    }>`
      select id, request_type, status, message, created_at, updated_at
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
        message: row.message,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
      })),
    };
  });
