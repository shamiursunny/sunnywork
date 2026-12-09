import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/.well-known/security.txt")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const origin = new URL(request.url).origin;
        const body = [
          "Contact: mailto:shamiur.sunny@gmail.com",
          `Expires: 2027-11-22T00:00:00.000Z`,
          `Policy: ${origin}/security`,
          `Canonical: ${origin}/.well-known/security.txt`,
          "Preferred-Languages: en",
          "",
        ].join("\n");
        return new Response(body, {
          headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
        });
      },
    },
  },
});
