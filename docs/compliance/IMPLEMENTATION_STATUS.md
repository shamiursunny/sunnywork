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
- [x] Apply migration `0009_privacy_requests.sql` to the active Neon production branch after an isolated-branch rehearsal.
- [x] Capture a manual Neon snapshot before the migration and verify the new table, indexes and constraints afterwards.
- [x] Document a manual fulfilment procedure, evidence-record template and acknowledgement/outcome communication templates.
- [ ] Implement and verify requester communications; no email notification integration is currently present.
- [ ] Confirm identity verification, jurisdiction-specific response periods, contact ownership and retention schedule.
- [ ] Validate complete export/deletion against all data stores, backups and subprocessors.
- [ ] Review privacy notice wording against confirmed legal entity, providers and markets.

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
- [ ] Test restoration from the manual Neon snapshot; snapshot creation alone is not a restore test.
- [ ] Establish retention, evidence, monitoring and release-control owners.
- [ ] Exercise incident response and disaster recovery.

## Deployment and data safety boundary

- Migration `0009_privacy_requests.sql` was rehearsed on an isolated Neon branch and then applied to the active production branch.
- A manual snapshot was created immediately before the production migration: `snap-bold-paper-a1bcb050`.
- Post-migration inspection confirmed the `public.privacy_requests` table, primary key, request/status checks, requester/reviewer foreign keys and requester-created index.
- Post-migration counts returned 0 privacy requests, 5 user rows, 6 session rows and 5 workspace snapshot rows. These are post-change counts, not a before/after data-integrity comparison.
- PR #10 was merged after GitHub Actions type-check, automated tests and build passed. The production Vercel deployment for commit `28f127b698e234d79803b3d1059e1b5a6fb6c108` reached `READY` as deployment `dpl_Bf24GLpFWeZ5jregXaSS7drTsdom`.
- The initial 15-minute Vercel runtime error/fatal log query returned no records. This does not replace browser-based end-to-end testing of sign-in, privacy submission and admin review.
- Vercel currently reports `sunnywork.shamiur.com` as attached but `verified: false`, with a pending TXT verification challenge. This conflicts with the previously reported working-domain state and must be checked in the Vercel/DNS dashboards. No DNS records were changed.
- PGlite tests are ephemeral and do not connect to Neon.
- The GitHub CI build step explicitly does not run database migrations. The migration is applied as a separate, rehearsed operation.
- No Vercel environment variables, authentication settings, secrets or DNS records were changed.
- No legal certification, audit opinion or compliance guarantee is claimed.

## Evidence baseline

- Repository: `shamiursunny/sunnywork`
- Main commit after PR #10: `28f127b698e234d79803b3d1059e1b5a6fb6c108`
- Phase 1 PR #5, Phase 2 PR #6, governance PR #7, migration-test PR #8, status PR #9 and privacy hardening PR #10 are merged.
- CI run #50463220080 passed type-check, automated tests and build for the privacy hardening changes.
- Remaining legal, provider, operational and security decisions are not treated as complete merely because their documentation exists.
