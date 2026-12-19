# Compliance programme change log

This log records source and evidence changes. It does not certify legal compliance or prove production controls.

## 19 December 2026 — Phase 2 merge

- Merged PR #6, `feat(privacy): Phase 2 privacy request intake`.
- Merge commit: `e5ec00c2eace668da3c12fa9ddfa538b71aac95e`.
- GitHub Actions run #85 / run ID `50459187094`: type-check passed; automated tests passed (249 passed, 4 skipped, 0 failed); production build passed.
- Vercel check on the PR head reported success.
- The migration `0009_privacy_requests.sql` was committed to source; it was subsequently applied to production on 19 December 2026 as recorded below.

## 19 December 2026 — Phase 3–4 governance and Phase 2 migration tests

- Merged PR #7, governance documentation, at `8c000171c3f6b34e7d3c6d2ace5334bcbf745adc` after CI type-check, automated tests, build and Vercel preview check passed.
- Merged PR #8, privacy migration tests, at `394b6b1874f6bc89c39c321da79c2a005007d0e6` after CI passed.
- The added PGlite tests verify migration application, table/index creation, request type/status constraints, reviewer/requester foreign-key lifecycle and migration idempotency. They do not connect to production Neon.
- CI run #50460132998 completed successfully: 221 tests passed, 4 skipped, 0 failed in the scripts suite; 32 passed, 0 failed in the additional test suite; type-check and build passed.
- The Phase 3–4 governance documents were subsequently merged in PR #7; they are no longer pending.

## 19 December 2026 — Privacy hardening, production migration and deployment

- Merged PR #10 at `28f127b698e234d79803b3d1059e1b5a6fb6c108`.
- CI run #50463220080 passed type-check, automated tests and build after a TypeScript type-export issue was corrected.
- Added pure privacy request/review validators, tests for validation and terminal status transitions, and further PGlite checks for requester-scoped history and terminal status updates.
- Rehearsed migration `0009_privacy_requests.sql` on an isolated Neon branch, then applied it to the active production branch.
- Created manual Neon snapshot `snap-bold-paper-a1bcb050` immediately before applying the migration.
- Verified the production table, primary key, allowed request/status constraints, requester/reviewer foreign keys and requester-created index. The new table contained zero rows at verification time.
- The migration is additive; no existing account or workspace records were updated by the migration SQL. Post-change counts were 5 users, 6 sessions and 5 workspace snapshots; these were not compared with a pre-migration baseline.
- Deployed Vercel production commit `28f127b698e234d79803b3d1059e1b5a6fb6c108`; deployment `dpl_Bf24GLpFWeZ5jregXaSS7drTsdom` reached `READY`.
- A 15-minute production runtime error/fatal log query returned no records. This is not a substitute for browser-based end-to-end tests.
- Vercel's current project-domain API response marks `sunnywork.shamiur.com` unverified with a pending TXT verification challenge. No DNS records were changed; this conflicts with the previously reported live-domain state and requires a separate dashboard/DNS check.

## Evidence gaps and remaining dependencies

- Snapshot restoration has not been tested.
- No requester email/notification integration is implemented.
- Complete account-wide export and erasure across authentication, billing, audit, providers and backups have not been implemented or independently verified.
- No live provider contracts, processing regions, training settings or retention terms have been verified.
- No independent penetration test, DAST, SAST or provider security audit has been performed as part of this programme.
- No incident response tabletop exercise or disaster recovery test has been performed.
- Owner and legal counsel decisions remain open in [OPEN_DECISIONS.md](./OPEN_DECISIONS.md).
