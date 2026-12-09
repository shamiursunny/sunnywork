# Host SUNNYWORK on Vercel with Neon and Google sign-in

This guide follows the configuration in this repository:

- Vercel hosts the TanStack Start application.
- Neon provides PostgreSQL.
- Better Auth handles local sessions and email/password accounts.
- Google OAuth is direct on your own deployed hostname.
- X sign-in continues through the Grok auth broker and requires production broker credentials.

## 1. Upload the source to GitHub

For an existing Sunnywork repository, use the dedicated working branch and do not replace `main`:

```bash
git clone https://github.com/shamiursunny/make-clone-saas.git
cd make-clone-saas
git switch sunnywork/deploy-neon-managed-auth
```

Extract the clean source ZIP into this directory, preserving `.git`. Then inspect and commit:

```bash
git status --short
git diff --check
git add -A
git status --short
git commit -m "Update Sunnywork source and deployment setup"
git push origin sunnywork/deploy-neon-managed-auth
```

Do not commit `.env`, secrets, database connection strings, OAuth credentials, `node_modules`, `.vercel`, build output or nested archives.

For a new empty repository, use `git init -b main`, add the files, commit, add the GitHub remote and push. See the README for the full commands and GitHub website upload steps.

## 2. Create the Neon database

1. Open [Neon Console](https://console.neon.tech/).
2. Create a project and select a region reasonably close to your Vercel region.
3. Open **Connect** and choose the branch, database and role.
4. Copy the **pooled** connection string (hostname includes `-pooler`) for application traffic. Set this as `DATABASE_URL`.
5. Copy the **direct** connection string (hostname does not include `-pooler`) for schema migrations. Set this as `DIRECT_URL`.
6. Keep both strings private. Both must point to the same Neon branch, database and role.

The runtime uses `pg` with a connection pool, so the pooled endpoint is appropriate for Vercel serverless application traffic. The migration runner prefers the direct endpoint. If `DIRECT_URL` is omitted, it falls back to `DATABASE_URL`.

Do not manually create the app tables. The repository migration script applies the SQL files in `migrations/`.

## 3. Import into Vercel

1. Open [Vercel](https://vercel.com/).
2. Choose **Add New → Project** and import the GitHub repository.
3. Set the Production Branch to `sunnywork/deploy-neon-managed-auth` only if you intentionally want that branch to deploy to Production. Otherwise keep it as a Preview branch and promote it later.
4. Framework preset: **Vite**.
5. Install command: `npm ci`.
6. Build command: `npm run build`.
7. Node.js version: **22.x**.
8. Deploy once to obtain the Vercel hostname. Then add the environment variables below and redeploy.

## 4. Configure Vercel environment variables

Open **Project → Settings → Environment Variables**.

| Name | Required | Value |
|---|---|---|
| `DATABASE_URL` | Yes for persistent data | Neon pooled connection string (`-pooler`). |
| `DIRECT_URL` | Recommended | Neon direct connection string (no `-pooler`); used for migrations. |
| `BETTER_AUTH_URL` | Yes for hosted auth | Exact deployed origin, e.g. `https://your-project.vercel.app`, without trailing slash. |
| `BETTER_AUTH_SECRET` | Yes | New random secret, 32+ characters. |
| `VITE_AUTH_ENABLED` | Yes | `true`. This is read during the client build. |
| `GOOGLE_CLIENT_ID` | For Google sign-in | Google OAuth Web client ID. |
| `GOOGLE_CLIENT_SECRET` | For Google sign-in | Matching Google OAuth Web client secret. |
| `VITE_GOOGLE_AUTH_ENABLED` | For Google sign-in | Set to `true` when Google OAuth credentials are configured. |
| `GROK_AUTH_CLIENT_ID` | For production X sign-in | Per-app client ID issued by the Grok auth broker. |
| `GROK_AUTH_CLIENT_SECRET` | For production X sign-in | Matching per-app broker secret. |
| `GROK_AUTH_ISSUER` | Optional for X sign-in | Defaults to `https://auth.grok.me`. |
| `VITE_GROK_AUTH_ENABLED` | Only for X sign-in | Set to `true` only when the matching production broker credentials are configured. |
| `POLLINATIONS_API_KEY` | Optional | Only if using the Pollinations-backed feature. |
| `XAI_API_KEY` | Optional | Only if using xAI-backed features. |

Generate `BETTER_AUTH_SECRET` on your own computer:

```bash
openssl rand -base64 32
```

Add the generated value directly to Vercel. Never commit it or paste it into source files.

Set Production variables for Production deployments. If Preview deployments are enabled, use a separate Neon branch/database and the matching Preview hostname for `BETTER_AUTH_URL`; do not let untrusted Preview builds migrate or write to your production database.

The current `npm run build` runs the Vite build and then `npm run db:migrate`. Therefore `DIRECT_URL` (or fallback `DATABASE_URL`) must be available to the build environment. `DATABASE_URL` must also be available at runtime. If Vercel has environment scoping controls, ensure the variables are available where the build and server functions need them.

## 5. Create the Google OAuth Web client

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a Google Cloud project.
3. Configure the Google Auth Platform consent screen (or **APIs & Services → OAuth consent screen**, depending on the current Console UI).
4. Set the app name, support email, developer contact and audience. The app uses basic `openid`, `email` and `profile` identity scopes.
5. While the consent screen is in **Testing**, add every Google account that needs access as a test user. To allow general users, complete Google's publishing and any verification requirements that apply.
6. Open **Credentials → Create credentials → OAuth client ID**.
7. Choose **Web application**.
8. Add this authorised JavaScript origin:

```text
https://YOUR-VERCEL-HOST
```

9. Add this exact authorised redirect URI:

```text
https://YOUR-VERCEL-HOST/api/auth/callback/google
```

10. For local testing, also add:

```text
http://localhost:8080
http://localhost:8080/api/auth/callback/google
```

11. Copy the generated client ID and secret to Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
12. Confirm `BETTER_AUTH_URL` exactly matches the deployed origin. Redeploy after changing variables.

The app's Google button uses direct Better Auth Google OAuth on non-sandbox hosts and asks Google to select an account. It does not request Gmail mailbox access. Production X sign-in uses the Grok broker callback `https://YOUR-VERCEL-HOST/api/auth/oauth2/callback/grok-x` and needs a broker client registered for that URL.

## 6. Email/password login

The login route also supports email/password registration and login. The current source enables Better Auth email/password with password lengths from 8 to 128 characters. No SMTP/email delivery provider is configured in the current source, so do not rely on verification or password-reset email delivery without separately implementing and testing an email provider.

## 7. Database migrations

`npm run build` runs `npm run db:migrate` after Vite builds. The migration runner:

- prefers `DIRECT_URL`, then falls back to `DATABASE_URL`;
- creates `_migrations` to track completed migration files;
- applies pending root-level `.sql` files in individual transactions;
- does not recurse into subdirectories;
- skips already-applied migration names.

Inspect any new migration before deployment. Existing migrations create tables and indexes; do not reset or drop a database to resolve migration errors.

## 8. Verify the deployment

1. Open `https://YOUR-VERCEL-HOST/login`.
2. Create an email/password account.
3. Sign out and test **Continue with Google** using an account allowed by the consent-screen audience.
4. Confirm successful sign-in redirects to `/org`.
5. Open `https://YOUR-VERCEL-HOST/api/health`.
6. Review the Vercel build and function logs for migration and database errors.

## Troubleshooting

- **`redirect_uri_mismatch`:** Google Console's callback URI must exactly match `https://YOUR-VERCEL-HOST/api/auth/callback/google`.
- **Invalid origin:** `BETTER_AUTH_URL` must match the exact browser origin, including scheme and hostname, with no trailing slash.
- **Missing tables:** ensure `DIRECT_URL` or `DATABASE_URL` is present in the build environment and redeploy. Review `[migrate]` log lines.
- **Data disappears:** configure Neon `DATABASE_URL`; the PGLite fallback is in-memory and is not persistent across server restarts.
- **Google login disabled:** set `VITE_AUTH_ENABLED=true` in the deployment environment and rebuild.
- **X sign-in fails:** production X sign-in requires a production Grok broker client registered for the deployed callback. The broker secret is not embedded in source. Set `VITE_GROK_AUTH_ENABLED=true` only after adding the matching server-side credentials.
- **Custom domain:** update `BETTER_AUTH_URL`, Google JavaScript origin and Google callback URI to the custom domain, then redeploy. Users may need to sign in again on the new hostname.
