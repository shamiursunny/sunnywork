import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/hooks/$token")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { acceptHook } = await import("@/lib/make/hooks.server");
        return acceptHook(params.token, request);
      },
    },
  },
});
