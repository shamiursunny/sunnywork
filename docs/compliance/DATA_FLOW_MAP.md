# Sunnywork data-flow map

**Status:** Initial architecture map from source inspection; incomplete pending production configuration and full call-path review.

## Actors and systems

- Workspace user / customer
- Sunnywork web application and server functions
- Better Auth identity and session layer
- Neon/Postgres production database (deployment context)
- Vercel hosting/runtime (deployment context)
- OAuth identity providers (Google and optional Grok broker)
- AI model endpoints (Pollinations-backed Maia, OpenAI-compatible, Gemini and user-configured custom endpoints)
- Paddle billing services
- User-selected APIs, websites and browser destinations
- GitHub repository and CI (source and build artefacts)

## Observed flows

| Flow | Data movement | Evidence | Main risk / action |
|---|---|---|---|
| Sign-in | User credentials or OAuth redirect/token exchange → Better Auth → user/session/account records | `src/lib/auth/server.ts`, `migrations/0001_auth.sql` | Confirm provider scopes, token encryption, retention and privacy disclosure |
| Workspace persistence | Authenticated user ID + workspace payload → `workspace_snapshots` | `src/lib/make/workspace.server.ts`, `migrations/0002_workspace.sql` | Inventory every payload field; verify isolation, export and deletion |
| Scenario execution | Trigger payload → engine → modules → step inputs/outputs → execution/workspace state | `src/lib/make/engine.ts` | Prevent secrets and unnecessary personal data entering logs or persisted snapshots |
| AI processing | Prompt/system text + workflow context → Maia/Pollinations, Gemini, OpenAI-compatible or custom endpoint → generated text returned to workflow engine | `src/lib/make/engine.ts`, `src/lib/make/server-fns.ts`, `src/lib/make/catalog.ts` | Confirm actual upstream model, provider contract, countries, retention, training and deletion terms |
| External API/browser | Workflow parameters and payload → proxy/browser service → user-selected URL → response | `src/lib/make/engine.ts`, `src/lib/make/server-fns.ts` | User-controlled destinations, outbound request security, personal-data disclosure and SSRF protections |
| MCP access | Bearer API key or session → authentication → workspace snapshot read → JSON-RPC response | `src/routes/api/mcp.ts`, API-key modules | Scope, rate limits, key rotation, access logging and data minimisation |
| Billing | Paddle webhook → signature check → local subscription/plan update | `src/lib/make/paddle.server.ts`, billing migrations | Verify live webhook configuration, data fields, roles and financial retention |
| Audit | User/admin action → audit helper → `audit_log` | `src/lib/make/audit.server.ts`, `migrations/0008_audit_log.sql` | Audit helper suppresses write errors; retention/access policy needs definition |
| Platform operations | Requests/build/runtime events → Vercel; database operations → Neon | Deployment context only | Verify actual regions, log access, retention, backup and support processing |

## Trust boundaries

1. Browser to Sunnywork server: authentication, CSRF/origin checks and request validation.
2. Sunnywork server to database: per-user data isolation and privileged server credentials.
3. Sunnywork server to AI and third-party providers: user content and credentials may leave Sunnywork.
4. Sunnywork server to arbitrary workflow destinations: destinations may be controlled by workspace users.
5. Admin functions: privileged access to payment and account settings.
6. Hosting/database operators: infrastructure access under provider contracts and controls.

## Items not yet proven

- Exact production regions and data residency.
- Complete active subprocessor/provider list.
- Provider-side retention, model-training, abuse-monitoring and support access.
- Whether workspace exports or deletions include all derived data, provider logs, backups and audit records.
- Complete inventory of analytics, telemetry, email delivery, crash reporting and edge logs.
- Whether all paths consistently strip secrets before persistence.
- Operational incident detection, escalation and notification timelines.

This map is an engineering starting point, not a formal record of processing activities or a verified network diagram. AI prompts and keys are transmitted through Sunnywork's server to the configured provider; generated outputs can flow to later workflow steps and may be included in workspace execution data. User-configured keys are stripped from the server-side workspace snapshot, but this does not prevent their transmission during a model call.
