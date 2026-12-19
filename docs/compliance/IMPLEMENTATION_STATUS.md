# Compliance programme implementation status

**Last updated:** 19 December 2026

## Phase 1 — Legal and data foundations

- [x] Verify repository, default branch and baseline commit.
- [x] Review current privacy, terms and security pages.
- [x] Inspect selected authentication, workspace persistence, workflow execution, audit, API-key, MCP and billing code.
- [x] Inspect selected schema migrations for identity, workspace, billing, API-key and audit records.
- [x] Create an initial jurisdictional legal register with official primary-source links where available.
- [x] Create a provisional data inventory and architecture flow map.
- [x] Record unresolved owner decisions and production evidence gaps.
- [x] Merge documentation-only Phase 1 PR #5 into `main` (merge commit `ddf1bebfe2161a258ee55c518b8aeb28edd1ac1e`).
- [ ] Full repository-wide personal-data and secret-flow audit.
- [ ] Verify live provider configuration, regions, contracts, backup/log retention and deletion behaviour.
- [ ] Owner and qualified legal counsel review of entity, markets, role allocation and notices.

## Phase 2 — Privacy and data-rights controls

- [x] Add authenticated privacy request intake for access, export, rectification, erasure, restriction, objection and other requests.
- [x] Scope request creation and history to the verified authenticated user.
- [x] Add bounded request details, a basic server-side open-request check and a best-effort audit event.
- [x] Explain manual review and the limited scope of current workspace export/erase controls in the product.
- [x] Add a privacy request workflow document.
- [x] Add an admin-only request queue and status controls using the existing server-side admin access check.
- [ ] Add requester communications and a documented evidence record for each fulfilment decision.
- [ ] Confirm identity verification, legal response periods, contact ownership and retention schedule.
- [x] Test migration SQL application, schema/index creation, request type/status constraints and foreign-key lifecycle in ephemeral PGlite.
- [ ] Add application-level tests for request validation, ownership isolation and status lifecycle.
- [ ] Validate export/deletion against all data stores, backups and subprocessors.
- [ ] Review privacy notice wording against confirmed legal entity, providers and markets.

## Phase 3 — Responsible AI governance

- [x] Create a source-derived AI system and feature inventory.
- [x] Document an interim responsible AI use baseline, provider evidence register and human-oversight requirements.
- [ ] Confirm intended purposes, customer markets, minors and consequential-decision restrictions with the owner and counsel.
- [ ] Verify provider contracts, model identity, processing regions, retention and training settings.
- [ ] Design and test product-level human approval gates for consequential downstream actions.
- [ ] Decide whether and how customer-facing AI disclosures must change after legal review.

## Phase 4 — Security and continuous compliance

- [x] Create a proposed incident response runbook and source-evidence security control register.
- [ ] Name primary and backup incident responders and test contact channels.
- [ ] Verify production infrastructure, backup, logging, access and provider controls.
- [ ] Perform threat modelling, security testing and remediation tracking.
- [ ] Establish retention, evidence, monitoring and release-control owners.
- [ ] Exercise incident response and disaster recovery.

## Change boundary

Phase 1 and Phase 2 source changes are merged. Phase 2 migration `0009_privacy_requests.sql` is in source but has **not** been applied to the production Neon database. Vercel deployment history reviewed after the merge did not show a production deployment of the Phase 2 merge commit. No Vercel settings, secrets or DNS were changed. No legal certification or compliance guarantee is made.

## Evidence baseline

- Repository: `shamiursunny/sunnywork`
- Current main after Phase 2 merge: `e5ec00c2eace668da3c12fa9ddfa538b71aac95e`
- Phase 3–4 governance documentation merged in PR #7 (`8c000171c3f6b34e7d3c6d2ace5334bcbf745adc`).
- Phase 2 migration tests merged in PR #8 (`394b6b1874f6bc89c39c321da79c2a005007d0e6`).
- Current main: `394b6b1874f6bc89c39c321da79c2a005007d0e6`.
