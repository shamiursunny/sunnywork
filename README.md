# SUNNYWORK

**SUNNYWORK** is a visual workspace for automations and agents.

- **Author:** Shamiur Rashid Sunny
- **Copyright holder:** Shamiur Rashid Sunny
- **Author website:** https://shamiur.com
- **Licence:** Proprietary. All rights reserved. See [LICENSE](./LICENSE).

This repository contains the application source. It does not contain deployment credentials. Production deployment requires a Neon PostgreSQL database, Vercel environment variables, and (for Google sign-in) a Google OAuth Web client.

## Contents

- [Requirements](#requirements)
- [Local development](#local-development)
- [Authentication](#authentication)
- [Deploy to Vercel with Neon](#deploy-to-vercel-with-neon)
- [Configure Google sign-in](#configure-google-sign-in)
- [Environment variables](#environment-variables)
- [Database migrations](#database-migrations)
- [Manual GitHub upload](#manual-github-upload)
- [Post-deployment checks](#post-deployment-checks)
- [Legal, AI and software regulatory readiness](#legal-ai-and-software-regulatory-readiness)
- [Ownership and third-party rights](#ownership-and-third-party-rights)

For a more detailed deployment checklist, read [HOSTING.md](./HOSTING.md).

## Requirements

- Node.js **22.x**.
- npm (use the committed `package-lock.json` and `npm ci`).
- A Neon PostgreSQL database for persistent hosted data.
- A Google Cloud project and OAuth **Web application** client for Google sign-in.
- A GitHub account and a Vercel account with permission to import this repository.

## Local development

```bash
git clone https://github.com/shamiursunny/sunnywork.git
cd sunnywork
npm ci
cp .env.example .env
```

Edit `.env` with local credentials. Never commit `.env`.

Start the development server:

```bash
npm run dev
```

Open http://localhost:8080.

Useful checks and commands:

```bash
npm run typecheck
npm test
npm run build
npm run db:migrate
```

**Important:** `npm run build` only builds the application. It does not modify a database. Run `npm run db:migrate` deliberately when you intend to apply schema changes.

## Authentication

The application uses Better Auth on its own same-origin `/api/auth/*` endpoints. When `DATABASE_URL` is configured, Better Auth and application data use PostgreSQL.

The login page (`/login`) supports:

The base production deployment works with email/password authentication. Google sign-in is an optional activation step: the server requires `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and the Google button is shown only when the build variable `VITE_GOOGLE_AUTH_ENABLED=true` is set.
2. **Email and password:** enabled in the current source. Passwords must be 8–128 characters. No outbound email provider is configured, so email verification messages and password-reset email delivery are not available until an email service is integrated.
3. **X sign-in:** optional and routed through the Grok auth broker. It is hidden unless `VITE_GROK_AUTH_ENABLED=true` is set at build time and matching production broker credentials are configured on the server.

Google sign-in uses the callback path:

```text
https://sunnywork.shamiur.com/api/auth/callback/google
```

The login flow returns users to `/org` after successful authentication. Google requests the basic OpenID, email and profile identity scopes; it does not request Gmail mailbox access.

## Deploy to Vercel with Neon

### 1. Create the Neon database

1. Sign in to [Neon Console](https://console.neon.tech/).
2. Create a Neon project or select a project/database you are authorised to use.
3. Choose a region reasonably close to the Vercel Functions region.
4. Open **Connect** and select the correct branch, database and role.
5. Copy the **pooled** connection string for application traffic. Its hostname includes `-pooler`. This is `DATABASE_URL`.
6. Copy the **direct** connection string for schema migrations. Its hostname does not include `-pooler`. This is `DIRECT_URL`.

Both connection strings must point to the same Neon branch, database and role. Keep them private. Use the pooled URL for app traffic and the direct URL for migrations.

### 2. Apply the initial database migrations

Do this once before sending production traffic to the app. From a trusted local terminal in the repository:

```bash
npm ci
export DIRECT_URL='PASTE_YOUR_NEON_DIRECT_CONNECTION_STRING'
npm run db:migrate
unset DIRECT_URL
```

The migration runner creates/updates its `_migrations` bookkeeping table and applies pending root-level SQL files in separate transactions. It skips migrations already recorded. Review migration SQL before applying future schema changes. Never use a production database URL for an unreviewed migration.

If your shell stores command history, avoid placing real credentials directly in a command that will be saved. Prefer a temporary environment variable entered interactively or a local secret manager.

### 3. Import this GitHub repository into Vercel

1. Open [Vercel](https://vercel.com/) and choose **Add New → Project**.
2. Import **shamiursunny/sunnywork** from GitHub. Authorise the GitHub integration if Vercel asks.
3. Set the **Production Branch** to `main`.
4. Set the project root directory to the repository root (`.`).
5. Use the repository's Vercel configuration: framework **TanStack Start**, install command `npm ci`, build command `npm run build`.
6. Set the Node.js version to **22.x**.
7. Add the Production environment variables listed below before deploying.
8. Deploy. Inspect the Vercel build log; do not treat a queued deployment as a successful deployment.

Do not enable automatic Production deployments from an unreviewed feature branch. Pull requests and non-production branches should be Preview deployments.

### 4. Configure Vercel environment variables

In **Vercel → Project → Settings → Environment Variables**, add the following for **Production**:

| Variable | Required | Value |
|---|---:|---|
| `DATABASE_URL` | Yes | Neon pooled PostgreSQL URL (hostname contains `-pooler`). |
| `BETTER_AUTH_URL` | Yes | Exact canonical production origin, e.g. `https://sunnywork.shamiur.com`; no trailing slash or path. |
| `BETTER_AUTH_SECRET` | Yes | A new strong random secret; never reuse a preview or development secret. |
| `VITE_AUTH_ENABLED` | Yes | `true`. |
| `GOOGLE_CLIENT_ID` | For Google login | Google OAuth Web client ID. |
| `GOOGLE_CLIENT_SECRET` | For Google login | Matching Google OAuth Web client secret. |
| `VITE_GOOGLE_AUTH_ENABLED` | For Google login | `true`. |
| `POLLINATIONS_API_KEY` | Optional | Only if using the Pollinations-backed features. |
| `XAI_API_KEY` | Optional | Only if using xAI-backed features. |
| `GROK_AUTH_CLIENT_ID` | Optional, X only | Per-app production client ID from the Grok auth broker. |
| `GROK_AUTH_CLIENT_SECRET` | Optional, X only | Matching per-app production client secret. |
| `GROK_AUTH_ISSUER` | Optional, X only | Defaults to `https://auth.grok.me`. |
| `VITE_GROK_AUTH_ENABLED` | Optional, X only | Set to `true` only when broker credentials are configured. |

`DIRECT_URL` is **not required by the Vercel build**. Migrations are intentionally separate from routine builds. Add `DIRECT_URL` to Vercel only if you later implement a separately controlled migration job; do not make every build mutate the production database.

Generate a fresh Better Auth secret locally:

```bash
openssl rand -base64 32
```

Paste the generated value directly into Vercel's sensitive environment-variable field. Do not put it in Git, the README, issue comments or chat.

For Preview deployments, use a separate Neon branch/database and a Preview-specific auth configuration. If you have not configured Preview OAuth and a stable Preview `BETTER_AUTH_URL`, set `VITE_AUTH_ENABLED=false` and `VITE_GOOGLE_AUTH_ENABLED=false` for Preview builds. Do not expose Production database credentials to untrusted Preview builds.

### 5. Configure Google sign-in

Google login is direct OAuth through Better Auth; it does not require a production Grok broker client.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Open **Google Auth Platform** (or **APIs & Services → OAuth consent screen**, depending on the Console layout).
3. Configure the app name, support email, developer contact and audience.
4. Request only the basic OpenID, email and profile scopes. This application does not need Gmail API access for sign-in.
5. If the OAuth consent screen is in **Testing**, add the Google accounts that should be allowed to sign in as test users. Complete Google's publishing/verification requirements before opening access to a wider audience.
6. Open **Credentials → Create credentials → OAuth client ID**.
7. Choose **Web application**.
8. Add this **Authorised JavaScript origin** (no path):

```text
https://sunnywork.shamiur.com
```

9. Add this exact **Authorised redirect URI**:

```text
https://sunnywork.shamiur.com/api/auth/callback/google
```

10. For local testing, also add:
    - Origin: `http://localhost:8080`
    - Redirect URI: `http://localhost:8080/api/auth/callback/google`
11. Copy the client ID and secret into Vercel as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
12. Set `VITE_GOOGLE_AUTH_ENABLED=true`, `VITE_AUTH_ENABLED=true`, and `BETTER_AUTH_URL` to the same production origin used in Google Console.
13. Redeploy after changing environment variables, then test Google sign-in with an account permitted by the consent-screen audience.

The origin and redirect URI must match the actual production domain exactly. If you later add a custom domain, add its origin and callback URI in Google Console and update `BETTER_AUTH_URL` in Vercel before testing it.

## Environment variables

See [`.env.example`](./.env.example) for a safe template. Never commit a real `.env` file. Variables prefixed with `VITE_` are included in the browser build and must never contain secrets. Keep OAuth client secrets, database URLs and `BETTER_AUTH_SECRET` server-side.

## Database migrations

The canonical schema files are the root-level `migrations/*.sql` files. The migration runner:

- uses `DIRECT_URL` first, otherwise `DATABASE_URL`;
- creates `_migrations` to record applied files;
- applies each pending SQL file in its own transaction;
- skips files already recorded;
- does not recurse into subdirectories.

The build command does **not** run migrations. This prevents routine Preview/Production builds from silently changing a database. Run `npm run db:migrate` deliberately before deploying a schema change, using the correct Neon branch and a reviewed migration.

## Manual GitHub upload

### Recommended: Git commands

For the existing repository:

```bash
git clone https://github.com/shamiursunny/sunnywork.git
cd sunnywork
git switch main
git pull --ff-only origin main
```

Extract the source ZIP into this directory, preserving the existing `.git` directory. Then review and push:

```bash
git status --short
git diff --check
git add -A
git status --short
git commit -m "Update Sunnywork"
git push origin main
```

Before committing, confirm that `.env`, credentials, database URLs, `node_modules`, `.vercel` and build output are not staged.

### GitHub website

1. Open [the Sunnywork repository](https://github.com/shamiursunny/sunnywork).
2. Select the intended branch using the branch selector.
3. Choose **Add file → Upload files**.
4. Extract the ZIP locally first; upload the extracted project files and folders, not the ZIP itself.
5. Review the file list and confirm that no secrets or local generated files are included.
6. Commit the upload to the intended branch. For substantial changes, use a feature branch and open a pull request into `main`.

Git commands are more reliable for large directory trees and preserve file structure.

## Post-deployment checks

After Vercel reports the deployment as **Ready**:

1. Open `https://sunnywork.shamiur.com/` and confirm the home page loads.
2. Open `/api/health`; it should return JSON containing `{"ok":true}`.
3. Open `/login` and confirm the Google button is visible.
4. Test Google sign-in and verify that it returns to `/org`.
5. Create an email/password account and sign in if you intend to offer that option.
6. Confirm the app's data persists after a new session or a serverless function restart.
7. Review Vercel Function logs and Neon query activity for errors.

A successful build alone does not prove OAuth, database persistence, billing, external AI integrations or every application workflow works. Test the features you plan to expose before inviting users.

## Troubleshooting

- **Google `redirect_uri_mismatch`:** the Google Console redirect URI must exactly equal `BETTER_AUTH_URL` plus `/api/auth/callback/google`.
- **Better Auth invalid origin:** `BETTER_AUTH_URL` must match the exact public origin, with no trailing slash.
- **Google button missing:** set `VITE_GOOGLE_AUTH_ENABLED=true` and `VITE_AUTH_ENABLED=true` for Production, then redeploy.
- **Database connection errors:** verify that `DATABASE_URL` is the Neon pooled URL for the intended branch/database/role and that the Neon project is active.
- **Missing tables:** run `npm run db:migrate` with the direct URL for the same Neon database, then inspect the migration output.
- **Data disappears after restart:** the app is probably using the PGLite fallback. Configure `DATABASE_URL` in the Production environment and redeploy.
- **X sign-in fails:** production X login requires a registered Grok broker client and matching server credentials; sandbox credentials are not valid for an arbitrary Vercel domain.
- **Preview login fails:** disable Preview auth until a separate Preview OAuth origin, secret and database have been configured.

## Legal, AI and software regulatory readiness

Sunnywork maintains a legal, privacy, responsible-AI and cybersecurity framework in [`docs/compliance/`](./docs/compliance/README.md). The framework includes a [jurisdictional legal and regulatory register](./docs/compliance/LEGAL_REGISTER.md), a [data inventory](./docs/compliance/DATA_INVENTORY.md), an [AI system inventory](./docs/compliance/AI_SYSTEM_INVENTORY.md), an [AI use policy](./docs/compliance/AI_USE_POLICY.md), an [AI provider register](./docs/compliance/AI_PROVIDER_REGISTER.md), [human-oversight guidance](./docs/compliance/AI_HUMAN_OVERSIGHT.md), and a [security control register](./docs/compliance/SECURITY_CONTROL_REGISTER.md).

### Laws and regulatory developments tracked

The following is a high-level screening summary, researched to **19 December 2026**. It is not an exhaustive worldwide legal survey. Applicability depends on Sunnywork's legal entity, customer locations, marketing, processing activities, contractual role, product features and statutory thresholds.

| Jurisdiction / instrument | Status and relevant timing | Sunnywork relevance and current position |
|---|---|---|
| **Bangladesh — Personal Data Protection Act 2026 (Act 63 of 2026)** | Enacted 10 April 2026; the Act specifies deemed commencement for most provisions, with separate commencement arrangements for certain sections. | Priority screening jurisdiction. Account, session, workspace, execution and customer-supplied content may contain personal data. Roles, lawful grounds, notices, rights, retention, transfers and security require legal and operational verification. |
| **Bangladesh — National Data Management Act 2026 (Act 80 of 2026) and Cyber Security Act 2026 (Act 81 of 2026)** | Enacted 10 April 2026; commencement and later amendments must be checked provision by provision. | Relevant to data governance and cybersecurity screening. Specific duties for Sunnywork have not been determined by counsel. |
| **European Union — AI Act (Regulation (EU) 2024/1689), as amended by Digital Omnibus on AI** | Progressive application. The Commission's current timeline includes Article 50 transparency and most rules from 2 August 2026, further provisions from 2 December 2026, Annex III high-risk rules from 2 December 2027, and specified regulated-product rules from 2 August 2028. | AI features, agents, model-provider roles, intended purposes, transparency and human oversight must be classified feature by feature. Having AI functionality does not by itself make Sunnywork a high-risk system or establish that every AI Act duty applies. |
| **European Union — Cyber Resilience Act (Regulation (EU) 2024/2847)** | Vulnerability and severe-incident reporting obligations began 11 September 2026 for covered products; the main obligations generally apply from 11 December 2027, subject to exceptions and role-specific rules. | Assess whether any Sunnywork distribution or offering is a product with digital elements and whether the company is a manufacturer or open-source software steward. A hosted SaaS service is not automatically within every CRA product obligation. |
| **European Union — GDPR and Data Act** | GDPR is in force. The Data Act has applied since 12 September 2025. | Assess territorial scope, controller/processor roles, rights, security, transfers, data access and cloud-switching obligations where the relevant activities and service relationships fall within scope. |
| **United Kingdom — UK GDPR, Data Protection Act 2018 and Data (Use and Access) Act 2025** | DUAA data-protection provisions have commenced in stages during 2025–2026; the ICO identifies 5 February 2026 for most remaining data-protection provisions and 19 June 2026 for the complaints-procedure requirement. | Review UK territorial scope, privacy notices, rights and complaint handling, controller/processor arrangements and any relevant automated-decision provisions. |
| **United States — Colorado HB 26-1263 (conversational AI) and SB 26-189 (automated decision-making)** | Both enacted in 2026. HB 26-1263 states an effective date of 1 January 2027; SB 26-189 creates requirements for covered consequential-decision ADMT, with key requirements beginning 1 January 2027. | Determine whether any public Sunnywork feature meets the statutory definition of a conversational AI service, and whether Sunnywork develops, supplies or deploys covered ADMT for consequential decisions. Do not assume general workflow AI is automatically covered. |
| **United States — California CCPA/CPRA and CPPA regulations** | Existing privacy regime with additional regulations on risk assessments, cybersecurity audits and automated decision-making effective from 1 January 2026. | Applicability depends on statutory business thresholds, activities, exemptions and the relevant processing. Threshold and ADMT screening remains open. |
| **India — Digital Personal Data Protection Act 2023 and DPDP Rules 2025** | Rules have staggered commencement: certain rules commenced on publication in November 2025; Rule 4 follows after one year; Rules 3, 5–16, 22 and 23 follow after 18 months. | Assess Indian territorial scope, notice/consent and other lawful processing requirements, rights, security, processors and commencement dates before serving Indian users. |
| **Australia — Privacy Act 1988 and Privacy and Other Legislation Amendment Act 2024** | From 10 December 2026, regulated entities must disclose specified use of automated decision-making that significantly affects individuals' rights or interests in their privacy policies. | Confirm whether Sunnywork is an APP entity and whether its own or customer-directed decision-making meets the statutory test; update notices and product disclosures if required. |
| **South Korea — AI Basic Act** | In force from 22 January 2026, with detailed requirements supported by implementing rules and guidance. | Assess market reach, provider/operator role, high-impact AI classification, transparency and applicable duties before offering covered services in South Korea. |
| **Brazil — proposed AI legal framework (PL 2338/2023)** | Tracked as a legislative watch item, not represented here as enacted law. Legislative status and final text must be rechecked before any launch or compliance decision. | Monitor the bill and assess Brazil's existing data-protection and consumer rules separately where applicable. |

Primary legislation, official regulators and government sources are linked in the [full legal register](./docs/compliance/LEGAL_REGISTER.md). That register records the research cut-off, status, commencement notes, applicability triggers and source links. Proposed bills and future commencement dates must not be presented as current duties before they legally take effect.

### What Sunnywork has implemented — and what is not yet proven

The repository contains an initial privacy-request intake and administrator-review workflow, privacy/data-flow documentation, an AI feature inventory, interim responsible-use restrictions, provider due-diligence records, human-oversight guidance and security-control/incident-response documentation. The privacy-request migration and application changes were tested and deployed as recorded in the compliance implementation status.

This is **compliance-oriented engineering work, not a declaration that Sunnywork is fully compliant with every current or upcoming law worldwide**. Important evidence and work remain outstanding, including:

- confirmation of the contracting legal entity, launch markets, customer categories, minors policy and intended AI use cases;
- verification of provider contracts, subprocessors, processing locations, retention, deletion and model-training settings;
- legal review of territorial scope, controller/processor roles, notices, terms, transfer mechanisms and sector-specific requirements;
- complete account-wide data export and erasure across application data, providers and backups;
- confirmation and testing of consequential-action human approval, AI transparency and other feature-level safeguards;
- named incident-response ownership, tested recovery procedures and independent security assessment.

Until these matters are resolved and evidenced, Sunnywork must not be described as certified, legally cleared, or universally compliant. The status of each control and outstanding action is maintained in [`IMPLEMENTATION_STATUS.md`](./docs/compliance/IMPLEMENTATION_STATUS.md) and [`OPEN_DECISIONS.md`](./docs/compliance/OPEN_DECISIONS.md). The register must be reviewed at least quarterly and whenever markets, providers, data flows or AI capabilities change.

## Ownership and third-party rights

Original SUNNYWORK application materials authored by **Shamiur Rashid Sunny** are proprietary to **Shamiur Rashid Sunny**. Author website: [https://shamiur.com](https://shamiur.com). See [LICENSE](./LICENSE).

This proprietary notice does not claim ownership of third-party packages, fonts, icons, images, documentation, services or other materials. Those remain subject to their own copyright notices and licence terms. Review third-party notices before redistribution.
