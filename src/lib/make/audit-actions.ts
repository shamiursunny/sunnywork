import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const listMyAudit = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { getSql } = await import("@/lib/db");
    const { listAudit } = await import("./audit.server");
    return { ok: true as const, entries: await listAudit(await getSql(), userId, 50) };
  });

export const adminAuditLog = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { callerIsAdmin } = await import("./admin-access.server");
    if (!(await callerIsAdmin(userId))) {
      return { ok: false as const, error: "This page is only for the SUNNYWORK admin account.", entries: [] };
    }
    const { getSql } = await import("@/lib/db");
    const { listAudit } = await import("./audit.server");
    return { ok: true as const, entries: await listAudit(await getSql(), null, 50) };
  });
