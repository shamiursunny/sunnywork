import { createFileRoute } from "@tanstack/react-router";
import { PLAN_LIMITS } from "@/lib/make/account";

export const Route = createFileRoute("/api/v1/me")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { authenticateRequest } = await import("@/lib/make/api-keys.server");
        const authUser = await authenticateRequest(request);
        if (!authUser) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        const { getSql } = await import("@/lib/db");
        const { loadUserSnapshot } = await import("@/lib/make/workspace.server");
        const snapshot = await loadUserSnapshot(await getSql(), authUser.userId);
        const plan = snapshot?.plan || "core";
        return Response.json({
          ok: true,
          userId: authUser.userId,
          email: authUser.email,
          via: authUser.via,
          plan,
          creditsUsed: snapshot?.payload.creditsUsed || 0,
          operationsLimit: PLAN_LIMITS[plan].operations,
          scenarios: snapshot?.payload.scenarios?.length || 0,
          datastores: snapshot?.payload.stores?.length || 0,
          webhooks: snapshot?.payload.webhooks?.length || 0,
        });
      },
    },
  },
});
