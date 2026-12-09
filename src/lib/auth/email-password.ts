/**
 * Local email/password sign-in (this app's Better Auth DB — not the broker).
 *
 * Enabled in the current Sunnywork login page. The login route uses
 * `authClient.signUp.email` and `authClient.signIn.email` from
 * `@/lib/auth/client`. Set this to false to disable local email/password auth.
 *
 * Do NOT edit `server.ts` for this — that file is frozen pre-wired config.
 */
export const emailAndPasswordEnabled = true;
