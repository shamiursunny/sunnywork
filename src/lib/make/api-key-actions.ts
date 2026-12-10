import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const listMyApiKeys = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const userId = (context as { userId: string }).userId;
    const { listApiKeys } = await import("./api-keys.server");
    return { ok: true as const, keys: await listApiKeys(userId) };
  });

export const createMyApiKey = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { name: string }) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    const { createApiKey } = await import("./api-keys.server");
    const created = await createApiKey(userId, data.name);
    const { getSql } = await import("@/lib/db");
    const { recordAudit } = await import("./audit.server");
    await recordAudit(await getSql(), userId, "api_key.created", created.info.id, created.info.name);
    return { ok: true as const, key: created.info, token: created.token };
  });

export const revokeMyApiKey = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const userId = (context as { userId: string }).userId;
    const { revokeApiKey } = await import("./api-keys.server");
    const revoked = await revokeApiKey(userId, data.id);
    if (!revoked) return { ok: false as const, error: "Key not found or already revoked." };
    const { getSql } = await import("@/lib/db");
    const { recordAudit } = await import("./audit.server");
    await recordAudit(await getSql(), userId, "api_key.revoked", data.id);
    return { ok: true as const };
  });
