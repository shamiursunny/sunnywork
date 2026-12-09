import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";
import { clientAddress, limitedResponse, payloadTooLarge, tooLargeResponse, tooMany } from "@/lib/make/guard";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const address = clientAddress(request);
        if (tooMany(`auth-read:${address}`, address === "local" ? 300 : 120)) return limitedResponse();
        return auth.handler(request);
      },
      POST: ({ request }) => {
        if (payloadTooLarge(request, 100_000)) return tooLargeResponse();
        const path = new URL(request.url).pathname;
        if (/\/(sign-in|sign-up|forget-password|request-password-reset|reset-password|change-password)(\/|$)/.test(path)) {
          const address = clientAddress(request);
          const limit = address === "local" ? 60 : 10;
          if (tooMany(`auth:${address}`, limit)) return limitedResponse();
        }
        return auth.handler(request);
      },
    },
  },
});
