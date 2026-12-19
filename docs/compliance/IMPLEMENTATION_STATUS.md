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
- [x] Add an admin-only request queue and status controls using the existing server-side admin access check.\n- [ ] Add requester communications and a documented evidence record for each fulfilment decision.
- [ ] Confirm identity verification, legal response periods, contact ownership and retention schedule.
- [ ] Test migration, request validation, ownership isolation and lifecycle behaviour.
- [ ] Validate export/deletion against all data stores, backups and subprocessors.
- [ ] Review privacy notice wording against confirmed legal entity, providers and markets.

## Phases 3–4 — Not started

- **Phase 3:** Responsible AI governance. Requires feature-by-feature AI classification, intended-purpose decisions, customer-use restrictions and provider evidence.
- **Phase 4:** Security and continuous compliance. Requires operational incident ownership, retention policy, evidence collection and defined release controls.

## Change boundary

Phase 1 was documentation-only and has been merged. Phase 2 is being developed on a separate feature branch. Its migration is a source change only and has **not** been applied to the production Neon database. No Vercel settings, secrets, DNS or production deployment have been changed. No legal certification or compliance guarantee is made.

## Evidence baseline

- Repository: `shamiursunny/sunnywork`
- Current main after Phase 1 merge: `ddf1bebfe2161a258ee55c518b8aeb28edd1ac1e`
- Phase 2 branch: `compliance/phase-2-privacy-controls-2026-12`
