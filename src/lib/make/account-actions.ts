import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

/**
 * Delete only the signed-in user's persisted workspace snapshot.
 * This module is intentionally not named *.server.ts: TanStack Start transforms
 * createServerFn into a client-safe RPC reference while keeping its handler on
 * the server. Database access remains dynamically imported inside the handler.
 */
export const deleteAccountData = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const userId = (context as { userId: string }).userId;
    await sql`delete from workspace_snapshots where user_id = ${userId}`;
    return { ok: true as const };
  });
