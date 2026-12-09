/**
 * Grok auth broker defaults.
 *
 * Production broker credentials must be injected through GROK_AUTH_CLIENT_ID
 * and GROK_AUTH_CLIENT_SECRET. Do not bake a shared client secret into source:
 * any value committed here would be exposed to everyone who can read the repo.
 */
export const GROK_ISSUER_DEFAULT = "https://auth.grok.me";

/**
 * The Grok live-preview host allowlist. A broker client must explicitly allow
 * these callback hosts; the application does not embed or invent a preview
 * client credential.
 */
export const PREVIEW_ALLOWED_HOSTS = ["*.grok-sandbox.com"] as const;
