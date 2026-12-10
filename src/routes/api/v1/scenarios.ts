import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/scenarios")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { authenticateRequest } = await import("@/lib/make/api-keys.server");
        const authUser = await authenticateRequest(request);
        if (!authUser) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        const { getSql } = await import("@/lib/db");
        const { loadUserSnapshot } = await import("@/lib/make/workspace.server");
        const snapshot = await loadUserSnapshot(await getSql(), authUser.userId);
        if (!snapshot) return Response.json({ ok: true, scenarios: [] });
        const read = await import("@/lib/make/api-read.server");
        return Response.json({ ok: true, scenarios: read.scenarioSummaries(snapshot.payload) });
      },
    },
  },
});
