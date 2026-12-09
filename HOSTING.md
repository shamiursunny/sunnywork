# SUNNYWORK production deployment checklist

This document describes the current repository configuration. Follow the steps in order. Do not skip the database migration or OAuth callback configuration.

## Deployment architecture

- GitHub repository: https://github.com/shamiursunny/sunnywork
- Production branch: `main`
- Hosting/build platform: Vercel
- Application framework: TanStack Start with Nitro's Vercel preset
- Runtime: Node.js 22.x
- Database: Neon PostgreSQL
- Authentication: Better Auth; direct Google OAuth and local email/password
- Optional X authentication: Grok auth broker

## A. Neon setup

1. Create/select a Neon project and production branch.
2. Select the database and role used by Sunnywork.
3. Copy the pooled connection string (hostname contains `-pooler`) as `DATABASE_URL`.
4. Copy the direct connection string (hostname has no `-pooler`) as `DIRECT_URL`.
5. Confirm both strings target the same branch, database and role.
6. Keep the strings private.

Apply migrations deliberately from the repository root, before the first production traffic:

```bash
npm ci
export DIRECT_URL='YOUR_NEON_DIRECT_CONNECTION_STRING'
npm run db:migrate
unset DIRECT_URL
```

Review the migration output. Do not run migrations against the wrong Neon branch. The migration runner is idempotent for files recorded in `_migrations`.

## B. Google OAuth setup

1. In Google Cloud Console, configure the Google Auth Platform consent screen, support email, developer contact and audience.
2. Create an OAuth Client ID of type **Web application**.
3. Set the authorised JavaScript origin to the exact production origin, for example `https://sunnywork.vercel.app`.
4. Set the authorised redirect URI to the exact production callback:

```text
https://sunnywork.vercel.app/api/auth/callback/google
```

5. Add test-user Google accounts if the consent screen remains in Testing.
6. Copy the client ID and secret to Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
7. Do not enable the Google button until these server credentials are configured.

The app uses OpenID Connect identity scopes (openid, email, profile), not Gmail mailbox scopes.

## C. Vercel project setup

1. In Vercel choose **Add New → Project** and import `shamiursunny/sunnywork`.
2. Set Production Branch to `main`.
3. Set Root Directory to `.`.
4. Framework: **TanStack Start**.
5. Install command: `npm ci`.
6. Build command: `npm run build`.
7. Node.js: **22.x**.
8. Function region: **Singapore (`sin1`)**, matching Neon AWS Singapore (`ap-southeast-1`); this is set in `vercel.json`.
9. Add the Production environment variables before deploying.
10. Deploy and inspect the full build log.

The existing Sunnywork Vercel project is already deployed. For automatic deployments on future GitHub pushes, open **Project → Settings → Git → Connect Git Repository**, select `shamiursunny/sunnywork`, and set `main` as the Production Branch. The current deployment was created directly from GitHub source; automatic Git integration is not connected until this step is completed.

### Required for the base Production deployment

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon pooled connection string |
| `BETTER_AUTH_URL` | Exact canonical public origin, no trailing slash |
| `BETTER_AUTH_SECRET` | Fresh random secret, generated with `openssl rand -base64 32` |
| `VITE_AUTH_ENABLED` | `true` |

### Optional Google sign-in environment variables

Add these only after creating the Google OAuth Web client:

| Name | Value |
|---|---|
| `GOOGLE_CLIENT_ID` | Google OAuth Web client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Web client secret |
| `VITE_GOOGLE_AUTH_ENABLED` | `true` (leave `false` until both server credentials are set) |

Optional server keys: `POLLINATIONS_API_KEY`, `XAI_API_KEY`. Optional X sign-in requires `GROK_AUTH_CLIENT_ID`, `GROK_AUTH_CLIENT_SECRET`, optional `GROK_AUTH_ISSUER`, and build variable `VITE_GROK_AUTH_ENABLED=true`.

`DIRECT_URL` is used for deliberate migrations and is not required by routine Vercel builds. Do not add a production direct database URL to untrusted Preview environments.

For Preview deployments, either configure a separate Neon branch and Preview-specific OAuth settings, or set `VITE_AUTH_ENABLED=false` and `VITE_GOOGLE_AUTH_ENABLED=false` in the Preview environment until that setup exists.

## D. Build and migration behaviour

- `npm run build` runs the app-env wrapper and Vite production build only.
- `npm run db:migrate` is a separate, explicit command.
- The migration runner prefers `DIRECT_URL`, falls back to `DATABASE_URL`, applies root-level `migrations/*.sql` in transactions, and records completed migrations in `_migrations`.
- Vercel deploy builds must not silently mutate the production database.

## E. Deployment verification

After Vercel marks the deployment **Ready**:

- [ ] Home page loads.
- [ ] `/api/health` returns `{"ok":true}`.
- [ ] `/login` shows the Google button.
- [ ] Google sign-in completes and redirects to `/org`.
- [ ] Email/password sign-up and sign-in work if enabled for users.
- [ ] User/session and app data persist in Neon after a new request.
- [ ] Vercel Function logs contain no unhandled errors.
- [ ] Neon shows connections/queries to the intended database.

A green build does not prove that Google OAuth, all application features or external service integrations work. Test each production feature before inviting users.

## F. Security checklist

- [ ] No `.env`, API key, OAuth secret or database URL is committed.
- [ ] `BETTER_AUTH_SECRET` is unique and private.
- [ ] Production and Preview databases are separated.
- [ ] Google OAuth origins and redirect URIs are exact.
- [ ] Preview auth is disabled until configured with its own origin/secrets/database.
- [ ] Migration SQL is reviewed before execution.
- [ ] Vercel deployment protection is configured intentionally for the chosen audience.
