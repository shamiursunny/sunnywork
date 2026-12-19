# Provisional data inventory

**Evidence cut-off:** `main` after Phase 2 migration-test merge (`394b6b1874f6bc89c39c321da79c2a005007d0e6`)  
**Status:** Partial code-and-migration review. Not a complete production data map.

This inventory records data types visible in inspected source and migration files. It does not prove what is populated in the live Neon database, what Vercel logs retain, where backups reside, or what external providers retain.

## 1. Observed data categories

| Category | Examples evidenced in repository | Storage / handling evidenced | Open verification |
|---|---|---|---|
| Account identity | Name, email, user ID, email verification, profile image | Better Auth `user` table in `migrations/0001_auth.sql` | Actual enabled providers, retention, deletion and identity-provider disclosures |
| Authentication/session | Session token, expiry, IP address, user agent; verification values | `session`, `account`, `verification` tables; Better Auth server configuration | Token lifecycle, log exposure, provider-side retention, backup expiry |
| OAuth credentials | Access, refresh and ID tokens; expiry and scopes | Better Auth `account` schema; source config enables OAuth token encryption at rest | Verify production encryption key/config, stored rows and provider scopes |
| Workspace content | Scenarios, modules, edges, agents, connections, webhooks, data stores, execution history, notes and settings | JSON-like `payload` in `workspace_snapshots`; workspace code; export capability described in privacy notice | Full schema of payload, actual fields, per-field personal/sensitive data, retention and deletion semantics |
| Workflow inputs and outputs | Trigger payloads, HTTP responses, browser results, provider outputs, variables and step logs | Execution engine constructs bundles and step logs; workspace snapshots may persist run history | Whether logs contain secrets, personal data or customer records; truncation and retention |
| AI prompts and outputs | Prompt, system text, model/provider, response text, custom endpoint and model settings | Engine calls Maia/Pollinations, OpenAI-compatible, Gemini and custom endpoints; agent configuration in workspace types | Actual provider endpoints, upstream model identity, regions, training/retention terms, subprocessors, request logging |
| Third-party connection secrets | API tokens and connection credentials | Privacy/security pages state connection secrets remain in browser and are stripped from saved workspace copies; runtime passes credentials to provider calls | Verify every client/server path, browser storage, backup, telemetry and accidental logs |
| API keys | Hashed key, prefix, name, creation, last-used, revoked timestamps | `api_keys` table; MCP route authenticates bearer key | Hash algorithm, expiry policy, rotation, deletion, audit and usage retention |
| Billing and subscription | Plan, payment status, invoice amount/currency/period/note; Paddle customer/subscription identifiers and settings | Billing tables and Paddle server code; checkout provider processes payments | Full migration inventory, seller/controller roles, invoice retention, actual payment processor configuration |
| Admin/audit | Actor user ID/email, action, target, detail, timestamp | `audit_log`; audit helper truncates target/detail lengths | Which actions are logged, access controls, retention, whether detail may contain personal data/secrets |
| Privacy requests | Request ID, user ID, request type, user-provided details, status, reviewer ID and timestamps | `privacy_requests` table in migration `0009_privacy_requests.sql`; user-scoped functions and admin-only review functions | Response deadlines, retention, requester communications and verified fulfilment evidence remain outstanding; migration is not applied to production Neon |
| Network/security metadata | Request IP, user agent, request headers, DNS and target host information | Auth session schema; security page describes rate limiting and outbound request checks | Vercel/edge/function logs, retention, access and region |
| User-supplied knowledge/content | Text chunks, files or records used by knowledge search and workflow modules | Knowledge chunking/search logic and workspace data-store types | Upload sources, file storage, provider exposure, data classification, deletion and backup behavior |

## 2. External recipients visible or described

- **Hosting/runtime:** Vercel is the deployed application platform according to project operating context. Actual region, log retention, support access and contractual terms were not verified in this repository review.
- **Database:** Neon/Postgres is the production database according to project operating context. The repository uses `DATABASE_URL`; database region, backup policy, retention, support access and DPA were not verified.
- **Authentication:** Better Auth is self-hosted in the application; OAuth providers are configured by environment variables. Google is directly configured in source when credentials are supplied; a Grok OAuth broker is also supported. Actual production configuration must be confirmed from deployment settings, not inferred from code.
- **AI providers:** Source implements Maia through Pollinations and supports user-configured OpenAI-compatible, Gemini and custom endpoints. The workflow engine also contains integrations for external services. Actual active providers, customer choices and their terms are not known from source alone.
- **Payments:** Paddle is integrated for checkout, subscription status and billing portal operations. The privacy notice says Paddle processes card checkout and Sunnywork does not store card numbers; validate the live integration and contractual role.
- **Workflow destinations:** Scenarios can call websites, APIs and browser modules selected/configured by users. These destinations may receive personal data or confidential business data included in workflow payloads.

## 3. Data-flow summary (high level)

1. A user signs in; account, session and OAuth metadata are handled by the application authentication layer and database.
2. The user creates workspace configuration and scenario content. The application stores a workspace snapshot keyed by user ID.
3. A scenario executes. Trigger inputs, module parameters and outputs flow through the execution engine. Network/browser modules may send data to customer-selected destinations.
4. AI modules send prompts and configured context to the selected model provider; provider output returns to the execution engine.
5. Billing events are received from Paddle and update local plan/subscription records after signature validation.
6. API-key-authenticated MCP requests read workspace data for the authenticated user.
7. Security and administrative actions may create audit entries and platform logs.

## 4. Important accuracy caveats

- The current privacy notice says connection secrets and agent API keys stay in the browser and are stripped before a workspace copy is saved. This is a public statement that requires a full path-by-path code verification before it is treated as a proven invariant.
- The code review shows API keys are represented in a server-side table as hashes and prefixes. That is a separate category from user-configured connection credentials and should not be conflated.
- The code review shows OAuth account tokens are persisted in the Better Auth schema; the auth configuration requests OAuth token encryption at rest. This must be validated in the live deployment.
- A data store or workflow payload can contain personal, sensitive, confidential or regulated information supplied by a customer. The product cannot assume all such content is anonymous.
- No claim is made here about live database contents, encryption at rest, database region, backup deletion, provider retention or complete subprocessor list.

## 5. Required next evidence

- Export a schema-only view of the live database without exposing row data or credentials.
- Inspect all migrations and all server/client paths that read, write, export, delete or log workspace data.
- Identify actual production Vercel and Neon regions and relevant DPAs / security terms.
- Record every active AI, OAuth, payment, analytics, email, error-monitoring and workflow provider, with processing region and retention terms.
- Test account deletion, workspace deletion and export against all stores and backups.
- Confirm whether user-provided workflow content is used for model training by any configured provider; do not promise a universal no-training position without contract evidence.

## 6. AI-specific data-flow clarification

Source inspection shows that the Maia module sends prompt/system text to Pollinations endpoints from the Sunnywork server. OpenAI-compatible, Gemini and custom AI modules send the prompt and API key from the server to the configured endpoint. User-configured agent keys are removed from the server-side workspace snapshot by `toAccountPayload`, but are supplied to the server when a provider call is made. Scenario execution and workspace state can retain generated outputs and related workflow data. Provider-side retention, model training, location and deletion are not established by source inspection.

See [AI system inventory](./AI_SYSTEM_INVENTORY.md) and [AI provider register](./AI_PROVIDER_REGISTER.md) for feature-level evidence and verification requirements.
