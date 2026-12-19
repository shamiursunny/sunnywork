# Compliance programme change log

This log records source and evidence changes. It does not certify legal compliance or prove production controls.

## 19 December 2026 — Phase 2 merge

- Merged PR #6, `feat(privacy): Phase 2 privacy request intake`.
- Merge commit: `e5ec00c2eace668da3c12fa9ddfa538b71aac95e`.
- GitHub Actions run #85 / run ID `50459187094`: type-check passed; automated tests passed (249 passed, 4 skipped, 0 failed); production build passed.
- Vercel check on the PR head reported success.
- The migration `0009_privacy_requests.sql` is committed to source but has not been applied to Neon.
- Vercel deployment history reviewed after the merge did not show a production deployment built from the Phase 2 merge commit. The latest production records returned were built from earlier `main` commits. This is a record of the queried deployment history, not a guarantee about every external deployment mechanism.

## 19 December 2026 — Phase 3 and Phase 4 documentation

- Created a source-derived AI feature inventory and AI provider evidence register.
- Added interim responsible AI use and human-oversight guidance.
- Added a proposed security incident response runbook and source-evidence security control register.
- Updated data inventory, data-flow map, open owner decisions and programme status.
- Changes are on `compliance/phases-3-4-governance-2026-12` pending CI and review.
- No production database, Vercel setting, secret, DNS record or deployment was changed by these documentation commits.

## Evidence gaps

- No live Neon migration execution or rollback test has been performed.
- No live provider contracts, processing regions, training settings or retention terms have been verified.
- No independent penetration test, DAST, SAST or provider security audit has been performed as part of this programme.
- No incident response tabletop exercise or recovery test has been performed.
- Owner and legal counsel decisions remain open in [OPEN_DECISIONS.md](./OPEN_DECISIONS.md).

## 19 December 2026 — Phase 3–4 governance and Phase 2 migration tests

- Merged PR #7, governance documentation, at `8c000171c3f6b34e7d3c6d2ace5334bcbf745adc` after CI type-check, automated tests, build and Vercel preview check passed.
- Merged PR #8, privacy migration tests, at `394b6b1874f6bc89c39c321da79c2a005007d0e6` after CI passed.
- The added PGlite tests verify migration application, table/index creation, request type/status constraints, reviewer/requester foreign-key lifecycle and migration idempotency. They do not connect to production Neon.
- CI run #50460132998 completed successfully: 221 tests passed, 4 skipped, 0 failed in the scripts suite; 32 passed, 0 failed in the additional test suite; type-check and build passed.
- Latest Vercel deployment records reviewed still showed production deployments from earlier commits, not the Phase 2 merge or subsequent documentation/test merges. No production deployment or Neon migration was triggered by this work.
