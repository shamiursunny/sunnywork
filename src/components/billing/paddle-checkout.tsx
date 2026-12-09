import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { paddleCheckoutConfig, paddlePortal } from "@/lib/make/paddle-actions";

type PaddleApi = {
  Environment: { set: (env: "sandbox" | "production") => void };
  Initialize: (options: { token: string; eventCallback?: (event: { name?: string }) => void }) => void;
  Checkout: {
    open: (options: {
      items: { priceId: string; quantity: number }[];
      customData?: Record<string, string>;
      customer?: { email: string };
    }) => void;
  };
};

declare global {
  interface Window {
    Paddle?: PaddleApi;
  }
}

let paddleReady: Promise<void> | null = null;
let paddleToken = "";

function loadPaddle(token: string, sandbox: boolean): Promise<void> {
  if (paddleReady && paddleToken === token) return paddleReady;
  paddleToken = token;
  paddleReady = new Promise((resolve, reject) => {
    const start = () => {
      const paddle = window.Paddle;
      if (!paddle) {
        reject(new Error("Paddle.js did not load."));
        return;
      }
      paddle.Environment.set(sandbox ? "sandbox" : "production");
      paddle.Initialize({
        token,
        eventCallback: (event) => {
          if (event.name === "checkout.completed") {
            toast.success("Paddle accepted the checkout. Pro turns on when the webhook arrives.");
          }
        },
      });
      resolve();
    };
    if (window.Paddle) {
      start();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = () => start();
    script.onerror = () => reject(new Error("Could not load Paddle.js."));
    document.head.appendChild(script);
  });
  return paddleReady;
}

export function PaddleCheckoutButton({ label = "Start Pro", variant = "default" }: { label?: string; variant?: "default" | "secondary" | "outline" }) {
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      const config = await paddleCheckoutConfig();
      if (!config.configured) {
        toast.error(config.message || "Payments are not ready.");
        return;
      }
      await loadPaddle(config.clientToken, config.sandbox);
      window.Paddle?.Checkout.open({
        items: [{ priceId: config.priceId, quantity: 1 }],
        customData: { userId: config.userId },
        ...(config.email ? { customer: { email: config.email } } : {}),
      });
    } catch {
      toast.error("Sign in before starting Pro.");
      window.location.assign("/login");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant={variant} disabled={busy} onClick={() => void open()}>
      {label}
    </Button>
  );
}

export function PaddlePortalButton() {
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      const result = await paddlePortal();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      window.location.assign(result.url);
    } catch {
      toast.error("Sign in before opening billing.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant="outline" disabled={busy} onClick={() => void open()}>
      Manage billing
    </Button>
  );
}
