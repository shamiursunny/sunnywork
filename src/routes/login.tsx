import { createFileRoute, Link, Navigate, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient, authEnabled, GROK_PROVIDERS, signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const router = useRouter();
  const { user, isPending } = useCurrentUserState();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (isPending) {
    return <div className="min-h-dvh bg-bg" aria-busy="true" aria-label="Loading session" />;
  }
  if (user) return <Navigate to="/org" />;

  async function social(providerId: string) {
    setBusy(providerId);
    try {
      await signIn(providerId, { callbackURL: "/org", errorCallbackURL: "/login" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed");
      setBusy(null);
    }
  }

  async function onEmail(e: React.FormEvent) {
    e.preventDefault();
    setBusy("email");
    try {
      if (mode === "up") {
        const { error } = await authClient.signUp.email({
          name: name.trim() || email.split("@")[0],
          email,
          password,
        });
        if (error) throw new Error(error.message || "Could not create account");
      } else {
        const { error } = await authClient.signIn.email({ email, password });
        if (error) throw new Error(error.message || "Could not sign in");
      }
      await authClient.getSession();
      await router.invalidate();
      await router.navigate({ to: "/org" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not continue");
      setBusy(null);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="inline-flex">
          <Logo />
        </Link>
        <h1 className="mt-8 font-display text-2xl font-semibold tracking-tight">
          {mode === "in" ? "Log in to SUNNYWORK" : "Create your account"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {GROK_PROVIDERS.length
            ? `Continue with ${GROK_PROVIDERS.map((p) => p.label).join(" or ")}, or your work email.`
            : "Sign in or create an account with your work email."}
        </p>

        {!authEnabled ? (
          <p className="mt-6 text-sm text-muted">Sign-in is disabled.</p>
        ) : (
          <>
            {GROK_PROVIDERS.length > 0 ? (
              <>
                <div className="mt-6 space-y-2">
                  {GROK_PROVIDERS.map((p) => (
                    <Button
                  key={p.providerId}
                  type="button"
                  variant="secondary"
                  className="h-11 w-full"
                  disabled={Boolean(busy)}
                  onClick={() => void social(p.providerId)}
                >
                  {p.label === "Google" ? <GoogleMark /> : <XMark />}
                  {busy === p.providerId ? "Connecting…" : `Continue with ${p.label}`}
                  </Button>
                  ))}
                </div>

                <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-subtle">
                  <span className="h-px flex-1 bg-border" />
                  or email
                  <span className="h-px flex-1 bg-border" />
                </div>
              </>
            ) : null}

            <form className="space-y-3" onSubmit={(e) => void onEmail(e)}>
              {mode === "up" ? (
                <Input
                  required
                  autoComplete="name"
                  placeholder="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              ) : null}
              <Input
                required
                type="email"
                autoComplete="email"
                placeholder="Work email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                required
                type="password"
                autoComplete={mode === "up" ? "new-password" : "current-password"}
                placeholder="Password"
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Button type="submit" className="h-11 w-full" disabled={Boolean(busy)}>
                {busy === "email" ? "Please wait…" : mode === "in" ? "Log in" : "Create account"}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-muted">
              {mode === "in" ? "New here?" : "Already have an account?"}{" "}
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => setMode(mode === "in" ? "up" : "in")}
              >
                {mode === "in" ? "Create an account" : "Log in"}
              </button>
            </p>
            <p className="mt-4 text-center text-xs leading-relaxed text-subtle">
              By continuing you agree to the{" "}
              <Link to="/terms" className="underline">
                terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" className="underline">
                privacy policy
              </Link>
              .
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.7h5.2c-.2 1.2-1.3 3.6-5.2 3.6-3.1 0-5.7-2.6-5.7-5.7S8.9 6.1 12 6.1c1.8 0 3 .8 3.7 1.4l2.5-2.4C16.7 3.7 14.5 2.8 12 2.8 6.9 2.8 2.8 6.9 2.8 12S6.9 21.2 12 21.2c5.5 0 9.1-3.9 9.1-9.3 0-.6 0-1-.1-1.7H12z"
      />
    </svg>
  );
}

function XMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">
      <path d="M14.7 10.3 22 2h-2.2l-6.3 7.1L8.4 2H2l7.8 11.1L2 22h2.2l6.9-7.8L15.6 22H22l-7.3-11.7Z" />
    </svg>
  );
}
