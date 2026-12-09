# SUNNYWORK

**SUNNYWORK** is a visual workspace for automations and agents.

- **Author:** Shamiur Rashid Sunny
- **Copyright holder:** Shamiur Rashid Sunny
- **Author website:** [https://shamiur.com](https://shamiur.com)
- **Licence:** Proprietary. All rights reserved. See [`LICENSE`](./LICENSE).

This repository contains the application source. It does not include deployment credentials. You must create and configure your own GitHub, Vercel, Neon and Google OAuth resources before production use.

## Contents

- [Requirements](#requirements)
- [Run locally](#run-locally)
- [Authentication options](#authentication-options)
- [Deploy to GitHub-and-Vercel with Neon](#deploy-to-github-and-vercel-with-neon)
- [Configure Google sign-in](#configure-google-sign-in)
- [Environment variables](#environment-variables)
- [Database migrations](#database-migrations)
- [Manual GitHub upload](#manual-github-upload)
- [Verification and troubleshooting](#verification-and-troubleshooting)
- [Ownership and third-party rights](#ownership-and-third-party-rights)

For the longer, ordered hosting walkthrough, see [`HOSTING.md`](./HOSTING.md).

## Requirements

- Node.js 22.x (use the same major version locally and on Vercel).
- npm (the repository includes `package-lock.json`).
- A PostgreSQL database for persistent hosted data. Neon is the documented option.
- A Google Cloud project and OAuth Web application client if you want Google sign-in on your own domain.

## Run locally

```bash
git clone https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPOSITORY.git
cd YOUR_REPOSITORY
npm ci
cp .env.example .env
```

Edit `.env` and add the values you need. Never commit `.env`.

Start the development server:

```bash
npm run dev
```

Open `http://localhost:8080`.

Useful commands:

```bash
npm run typecheck
npm test
npm run build
npm run db:migrate
```

`npm run build` runs the production Vite build and then the database migration command. The migration command skips when neither `DIRECT_URL` nor `DATABASE_URL` is available. Do not point a local build at a production database unless you deliberately intend to apply the pending migrations.

## Authentication options

The application uses Better Auth at the same-origin `/api/auth/*` routes and stores users and sessions in PostgreSQL when `DATABASE_URL` is configured.

The login page (`/login`) provides:

1. **Continue with Google.** On your own Vercel/custom domain, configure `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to use Google's OAuth directly.
2. **Continue with X.** This uses the Grok authentication broker. A production deployment needs a broker client registered for the deployed X callback `https://YOUR-VERCEL-HOST/api/auth/oauth2/callback/grok-x`. No broker client secret is embedded in this repository; the X button is hidden unless `VITE_GROK_AUTH_ENABLED=true` is set in the client build and matching server credentials are configured.
3. **Email and password.** The current source enables Better Auth email/password sign-up and sign-in. Password length is configured between 8 and 128 characters. The application does not currently configure an outbound email provider for verification or password-reset delivery, so do not assume those email workflows are operational.

Google sign-in returns to `/org` after a successful login. The Google callback path is `/api/auth/callback/google`.

## Deploy to GitHub and Vercel with Neon

The recommended topology is:

- **GitHub:** source control.
- **Vercel:** builds and hosts the TanStack Start application.
- **Neon:** managed PostgreSQL.
- **Better Auth:** application sessions and identity records.
- **Google OAuth:** direct Google sign-in on the deployed hostname.

### 1. Create or choose a Neon project

1. Sign in to [Neon Console](https://console.neon.tech/).
2. Create a project (or choose a project/database you are authorised to use).
3. Choose a region close to the Vercel deployment region.
4. Open **Connect** and select the branch, database and role.
5. Copy the **pooled** connection string for application traffic. Its hostname contains `-pooler`.
6. Also copy the **direct** connection string for schema migrations. Its hostname does not contain `-pooler`.

Keep both strings private. The application uses `DATABASE_URL` for normal database queries and Better Auth. The migration script prefers `DIRECT_URL` and falls back to `DATABASE_URL` if `DIRECT_URL` is not set. Both URLs must point to the same Neon branch and database.

### 2. Push the source to GitHub

Create a repository in your GitHub account. If you are updating the existing Sunnywork repository, use the dedicated working branch and do not replace `main`:

```bash
git clone https://github.com/shamiursunny/make-clone-saas.git
cd make-clone-saas
git switch sunnywork/deploy-neon-managed-auth
```

Extract the clean source ZIP into this working directory, replacing the project files but keeping the `.git` directory. Review the changes before committing:

```bash
git status --short
git diff --stat
git diff --check
```

Check carefully that `.env`, secrets, database URLs and OAuth client secrets are not staged. Then:

```bash
git add -A
git status --short
git commit -m "docs: complete Sunnywork deployment setup"
git push origin sunnywork/deploy-neon-managed-auth
```

If you are starting with a completely empty repository instead, follow the alternative commands in [Manual GitHub upload](#manual-github-upload).

### 3. Import the repository into Vercel

1. Sign in to [Vercel](https://vercel.com/).
2. Choose **Add New → Project** and import the GitHub repository.
3. Select the deployment branch `sunnywork/deploy-neon-managed-auth` as the Production Branch if you want Vercel's Production deployment to follow that branch. Otherwise keep it as a Preview branch until you are ready.
4. Framework preset: Vite (the repository contains `vercel.json`).
5. Install command: `npm ci`.
6. Build command: `npm run build`.
7. Set the Node.js version to **22.x** in the Vercel project settings.
8. Deploy once to obtain the Vercel hostname. Then configure the environment variables and redeploy.

Do not assume that a successful Vercel build proves Google OAuth works. Complete the Google setup below and test an actual sign-in.

### 4. Add Vercel environment variables

Open **Project → Settings → Environment Variables**. Add the variables to the environments you intend to use. For Production, use the production hostname in `BETTER_AUTH_URL`. For Preview deployments, use the actual Preview hostname or configure a separate Preview OAuth client and database. Avoid sharing a production database with untrusted Preview deployments.

| Variable | Required? | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes for persistent hosted data | Neon pooled PostgreSQL connection string (`-pooler` hostname). |
| `DIRECT_URL` | Recommended | Neon direct PostgreSQL connection string, used by the migration script. |
| `BETTER_AUTH_URL` | Yes for hosted authentication | Exact public origin, e.g. `https://your-project.vercel.app`, with no trailing slash. |
| `BETTER_AUTH_SECRET` | Yes | Long random secret used to protect Better Auth sessions and tokens. |
| `VITE_AUTH_ENABLED` | Yes, set to `true` | Keeps the login UI enabled in the built client. |
| `GOOGLE_CLIENT_ID` | Yes for direct Google login | OAuth client ID from Google Cloud. |
| `GOOGLE_CLIENT_SECRET` | Yes for direct Google login | OAuth client secret from Google Cloud. |
| `VITE_GOOGLE_AUTH_ENABLED` | Yes for Google button | Set to `true` when Google OAuth credentials are configured. |
| `GROK_AUTH_CLIENT_ID` | Only for production X sign-in | Per-app client ID issued by the Grok auth broker. |
| `GROK_AUTH_CLIENT_SECRET` | Only for production X sign-in | Matching per-app broker secret. |
| `GROK_AUTH_ISSUER` | Optional for X sign-in | Broker issuer; defaults in the source to `https://auth.grok.me`. |
| `VITE_GROK_AUTH_ENABLED` | Only for X sign-in | Set to `true` only when the matching production broker credentials are configured. |
| `POLLINATIONS_API_KEY` | Optional | Used only by features that call the Pollinations service. |
| `XAI_API_KEY` | Optional | Used only by features that call xAI. |

Generate a new Better Auth secret locally:

```bash
openssl rand -base64 32
```

Paste the generated value directly into Vercel's secret environment variable field. Do not put it in source code, README files, GitHub issues or chat messages.

The Vercel build must be able to read `DATABASE_URL` and `DIRECT_URL` because the current build command runs database migrations. The runtime also needs `DATABASE_URL`. Mark secrets as sensitive where Vercel offers that option.

## Configure Google sign-in

Google sign-in on your own domain is direct OAuth through Better Auth. It does not require a production Grok broker client.

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or select a Google Cloud project.
3. Open **Google Auth Platform** (or **APIs & Services → OAuth consent screen**, depending on the Console layout).
4. Configure the app name, support email, developer contact and audience.
5. Request only the basic OpenID, email and profile scopes used by this application.
6. If the consent screen is in **Testing**, add each account that should be allowed to sign in as a test user. To allow general Google accounts, complete the publishing/verification steps Google requires for your app.
7. Open **Credentials → Create credentials → OAuth client ID**.
8. Select **Web application**.
9. Add the authorised JavaScript origin for the deployed site:

```text
https://YOUR-VERCEL-HOST
```

10. Add the exact authorised redirect URI:

```text
https://YOUR-VERCEL-HOST/api/auth/callback/google
```

For local development, also add:

```text
http://localhost:8080
http://localhost:8080/api/auth/callback/google
```

11. Copy the OAuth client ID and secret into Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
12. Confirm `BETTER_AUTH_URL` exactly matches the deployed origin, with no trailing slash.
13. Redeploy after changing environment variables.

The Google button asks Google to select an account. The app requests the basic `openid`, `email` and `profile` identity scopes; it does not request Gmail mailbox access.

## Database migrations

Migration files live in `migrations/`. The current migration runner:

- creates `_migrations` to record completed files;
- applies each pending root-level `.sql` file in its own transaction;
- skips already-recorded migrations;
- prefers `DIRECT_URL` and otherwise uses `DATABASE_URL`;
- does not recursively apply files in subdirectories.

The Vercel `npm run build` command currently runs `npm run db:migrate` after the Vite build. Use separate Neon branches/databases for Production and Preview environments if both deploy automatically. Review new migration SQL before deploying it. The existing migrations are additive table/index creation scripts; do not manually drop or reset a database to resolve a migration error.

## Manual GitHub upload

### Git command method (recommended)

For an existing repository, clone it and switch to the intended branch first. Do not initialise a second Git repository inside an existing clone.

```bash
git clone https://github.com/shamiursunny/make-clone-saas.git
cd make-clone-saas
git switch sunnywork/deploy-neon-managed-auth
```

Extract the clean ZIP into this directory, preserving `.git`. Then:

```bash
git status --short
git diff --check
git add -A
git status --short
git commit -m "Update Sunnywork source and deployment documentation"
git push origin sunnywork/deploy-neon-managed-auth
```

If the branch does not exist yet, create it from the current default branch:

```bash
git fetch origin
git switch -c sunnywork/deploy-neon-managed-auth origin/main
```

After extraction and review, commit and push as above.

For a brand-new empty GitHub repository:

```bash
git init -b main
git add -A
git status --short
git commit -m "Initial Sunnywork source"
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

### GitHub website method

1. Open your repository on GitHub and switch to the target branch using the branch selector.
2. Choose **Add file → Upload files**.
3. Extract the ZIP on your computer first. Upload the project files and folders, not the ZIP archive itself.
4. Do not upload `.env`, `node_modules`, `.vercel`, build output, screenshots, database files or nested source archives.
5. Review the changed-file list. Confirm no credentials or private connection strings appear.
6. Enter a descriptive commit message and commit directly to the working branch, or create a pull request if that is your preferred review process.

The Git command method is preferable for this project because it contains many files and nested folders.

## Verification and troubleshooting

After deployment:

1. Open `https://YOUR-VERCEL-HOST/login`.
2. Create an email/password account, or use **Continue with Google**.
3. Confirm successful sign-in redirects to `/org`.
4. Open `https://YOUR-VERCEL-HOST/api/health` and confirm it returns a healthy response.
5. Check Vercel function/build logs if authentication or database access fails.

Common issues:

- **Google `redirect_uri_mismatch`:** the Google Console callback must exactly match `BETTER_AUTH_URL` plus `/api/auth/callback/google`.
- **Better Auth invalid origin:** `BETTER_AUTH_URL` must match the exact browser origin.
- **Database tables missing:** ensure `DIRECT_URL` or `DATABASE_URL` is available to the Vercel build, then redeploy and inspect migration logs.
- **Data disappears after restart:** the app is probably using its in-memory PGLite fallback. Configure Neon `DATABASE_URL`.
- **Google login is disabled:** confirm `VITE_AUTH_ENABLED=true` is set for the deployment build and redeploy.
- **X login fails on Vercel:** configure a production Grok broker client. The sandbox preview client is not valid for arbitrary Vercel callback URLs.

## Ownership and third-party rights

Original SUNNYWORK application materials are attributed to **Shamiur Rashid Sunny**, with the author website [shamiur.com](https://shamiur.com). The repository's proprietary licence is in [`LICENSE`](./LICENSE).

Third-party packages, fonts, icons, assets, services and any separately licensed materials remain subject to their own copyright notices and licence terms. The SUNNYWORK licence does not grant ownership of third-party materials or services. Review the relevant notices before redistributing a build.
