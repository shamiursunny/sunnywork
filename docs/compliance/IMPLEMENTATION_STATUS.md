# Compliance programme implementation status

**Last updated:** 19 December 2026

## Phase 1 — Legal and data foundations

- [x] Verify repository, default branch and baseline commit.
- [x] Review key privacy, terms and security pages and selected data-handling paths.
- [x] Create an initial jurisdictional legal register with official primary-source links where available.
- [x] Create a provisional data inventory and architecture flow map.
- [x] Record unresolved owner decisions and production evidence gaps.
- [ ] Complete repository-wide personal-data and secret-flow review.
- [ ] Verify live provider configuration, regions, contracts, backup/log retention and deletion behaviour.
- [ ] Obtain owner and qualified legal counsel review of entity, markets, role allocation and notices.

## Phase 2 — Privacy and data-rights controls

- [x] Add authenticated privacy request intake for access, export, rectification, erasure, restriction, objection and other requests.
- [x] Scope requester history to the authenticated user and protect the admin queue with the existing server-side admin check.
- [x] Extract request and review validation into pure functions with automated tests.
- [x] Restrict admin status updates to pending/in-review records so terminal requests cannot be reopened through the current action.
- [x] Test migration schema, constraints, foreign-key lifecycle, requester-scoped query behaviour and terminal status update behaviour in ephemeral PGlite.
- [x] Document a manual fulfilment procedure, evidence-record template and acknowledgement/outcome communication templates.
- [ ] Implement and verify requester communications; no email notification integration is currently present.
- [ ] Confirm identity verification, jurisdiction-specific response periods, contact ownership and retention schedule.
- [ ] Validate complete export/deletion against all data stores, backups and subprocessors.
- [ ] Review privacy notice wording against confirmed legal entity, providers and markets.
- [ ] Apply migration `0009_privacy_requests.sql` to production only after a production-safe rehearsal, backup/restore readiness check and explicit approval.

## Phase 3 — Responsible AI governance

- [x] Create a source-derived AI system and feature inventory.
- [x] Document interim responsible AI use, provider evidence and human-oversight requirements.
- [ ] Confirm intended purposes, customer markets, minors and consequential-decision restrictions with the owner and counsel.
- [ ] Verify provider contracts, model identity, processing regions, retention and training settings.
- [ ] Design and test product-level human approval gates for consequential downstream actions.
- [ ] Decide customer-facing AI disclosures after legal and product review.

## Phase 4 — Security and continuous compliance

- [x] Create an incident response runbook and source-evidence security control register.
- [x] Document response sequence, evidence fields and readiness gaps.
- [ ] Name primary and backup incident responders and test contact channels.
- [ ] Verify production infrastructure, backup, logging, access and provider controls.
- [ ] Complete threat modelling and independent security testing, with remediation tracked.
- [ ] Establish retention, evidence, monitoring and release-control owners.
- [ ] Exercise incident response and disaster recovery.

## Deployment and data safety boundary

- Migration `0009_privacy_requests.sql` is committed to source. Production application is not confirmed and must not be inferred from CI/PGlite tests.
- PGlite tests are ephemeral and do not connect to Neon.
- The GitHub CI build step explicitly does not run database migrations. The migration script is a separate explicit command.
- No production database migration, Vercel setting, secret, DNS change or deployment was performed as part of this hardening branch.
- Do not deploy the privacy-request routes to production before confirming the production schema, otherwise the routes may query a table that does not exist.
- Production release requires a rehearsed migration/rollback plan, verified backup/restore path, exact target confirmation and explicit approval.

## Evidence baseline

- Repository: `shamiursunny/sunnywork`
- Baseline main before this branch: `809b3c627cdf3cb9cbc287a24d64561f28e5211a`
- Phase 1 PR #5, Phase 2 PR #6, governance PR #7, migration-test PR #8 and status PR #9 are merged.
- This branch adds privacy validation/lifecycle hardening and tests; it is not yet merged.
- Automated test and build results for this branch are pending CI.
- No legal certification, audit opinion or compliance guarantee is claimed.
