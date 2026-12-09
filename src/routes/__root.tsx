import { createRootRoute, HeadContent, Link, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { AppErrorComponent } from "@/lib/error-component";
import { Toaster } from "sonner";
import appCss from "../styles.css?url";

const APP_NAME = "SUNNYWORK";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: APP_NAME },
      {
        name: "description",
        content:
          "SUNNYWORK is the visual platform to build, run, and manage AI agents and automations. Connect apps, drag modules, and go live in minutes.",
      },
      { name: "author", content: "Shamiur Rashid Sunny" },
      { name: "copyright", content: "Copyright 2026 Shamiur Rashid Sunny. All rights reserved." },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  errorComponent: AppErrorComponent,
  notFoundComponent: NotFoundPage,
  component: () => (
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-bg font-sans text-fg">
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
          <Toaster
            position="bottom-right"
            toastOptions={{
              className:
                "font-sans !bg-surface !text-fg !border-border !shadow-[var(--shadow-soft)]",
            }}
          />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});

function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-sm font-medium text-muted">404</p>
      <h1 className="font-display text-2xl font-semibold">This page does not exist</h1>
      <p className="max-w-md text-sm text-muted">The address is wrong, or the page was removed.</p>
      <Link to="/" className="text-sm font-medium text-primary hover:underline">
        Back to the home page
      </Link>
    </main>
  );
}
