# Security control register and verification plan

**Status:** Initial code-evidence register. This is not a penetration test, security audit or certification.

## Controls visible in repository

| Area | Observed evidence | Limitation / required verification |
|---|---|---|
| Authentication | Better Auth server and authenticated server-function middleware | Verify production settings, session lifetime, cookie flags, account recovery and admin MFA posture. |
| Workspace isolation | Workspace snapshot functions scope database reads/writes by authenticated user ID | Test all server functions, APIs, exports and admin paths for cross-tenant access. |
| Secret handling | `toAccountPayload` strips connection secrets and agent API keys from saved snapshots | Keys are held in browser state and sent to the server for provider calls; assess browser compromise, request logging and third-party exposure. |
| Outbound HTTP | `safeFetch` validates URL scheme, checks DNS results, blocks private/metadata addresses and rechecks redirects | Review every outbound code path; test DNS rebinding, IPv6, redirects, custom endpoints and browser runner independently. |
| Rate limiting | `tooMany` uses an in-memory Map with a 60-second window | Process-local and non-durable; not a distributed limit across serverless instances. Confirm platform-level protections and abuse monitoring. |
| Audit | `recordAudit` writes to `audit_log` | Helper catches and suppresses write failures. Audit is best-effort, not guaranteed tamper-resistant evidence. |
| Request size | Request handlers include size checks in selected paths | Confirm coverage across all routes, streamed bodies and proxy paths. |
| CI | GitHub Actions runs Node 22, locked install, TypeScript type-check, tests and build | Current workflow does not itself prove dependency vulnerability scanning, SAST, DAST, migration safety or production configuration. |
| Database migrations | Explicit `npm run db:migrate` script uses `DIRECT_URL` or `DATABASE_URL`; CI build step says it does not run migrations | Confirm Vercel build/deployment commands and environment settings before any production rollout. |

## Evidence not established

- Independent penetration test or vulnerability assessment.
- Formal security certification or audited control framework.
- Production encryption-at-rest configuration, backup encryption and restore test.
- Centralised/durable rate limiting and alerting.
- Tamper-resistant audit retention and privileged audit review.
- Full provider/subprocessor inventory and security contract review.
- Tested incident response, disaster recovery and breach notification procedures.
- Verified account deletion and provider/backup erasure.
- MFA requirement for all privileged accounts.

## Verification backlog

1. Complete a repository-wide threat model and personal-data/secret-flow review.
2. Test tenant isolation and admin authorisation, including negative cases.
3. Review SSRF protections and every outbound network path.
4. Confirm production Vercel/Neon regions, access policies, backups, logs and restore procedures.
5. Run dependency, static, dynamic and external security testing with findings tracked to closure.
6. Establish durable rate limiting, security monitoring and alert ownership.
7. Validate migration and rollback procedures in a non-production database.
8. Test privacy request ownership, lifecycle and data export/deletion across every store.
9. Assign control owners, evidence locations, review dates and exceptions.

## Release evidence

A control may be marked verified only when the evidence is dated, reproducible and reviewed. Source code alone is insufficient for production configuration or operational controls.
