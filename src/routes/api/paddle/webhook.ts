import { createFileRoute } from "@tanstack/react-router";
import { clientAddress, limitedResponse, payloadTooLarge, tooLargeResponse, tooMany } from "@/lib/make/guard";

export const Route = createFileRoute("/api/paddle/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (payloadTooLarge(request)) return tooLargeResponse();
        if (tooMany(`paddle:${clientAddress(request)}`, 60)) return limitedResponse();
        const { acceptPaddleWebhook } = await import("@/lib/make/paddle.server");
        return acceptPaddleWebhook(request);
      },
    },
  },
});
