# TODO_AUTOMATION.md

Last Updated: 2026-12-11
Current Active Task: Task 2 - Step-level execution logs & per-step/run replay support (In Progress)
Branch / Environment Notes: main; Vercel production at https://sunnywork.shamiur.com; Neon + PGLite fallback
Next Action for New Session: Continue Task 2 implementation and verification, then update this file.

## Completed Tasks
- (none yet)

## Remaining Tasks (Ordered Queue)

1. Retry policy with exponential backoff & Dead-Letter Queue (DLQ) with inspect/replay support
   - Acceptance: configurable max attempts + backoff; failed runs/events captured in DLQ; replay action works
   - Verification: typecheck, lint, unit tests, migration check

2. Step-level execution logs & per-step/run replay support
   - Acceptance: per-step input/output/status stored; replay from step or run
   - Verification: typecheck, lint, tests

3. Scenario versioning & one-click rollback tied to /org/deploy and /org/rollout
   - Acceptance: snapshot on save/deploy; rollback restores scenario
   - Verification: typecheck, lint, tests

4. Date/time utilities (timezone conversion, formatting, add/subtract intervals)
   - Acceptance: module in catalog + engine handler + sample fields
   - Verification: typecheck, lint, tests

5. Datastore/DB-backed deduplication & idempotency guard (unique key + TTL)
   - Acceptance: dedup by key with TTL, backed by datastore/DB
   - Verification: typecheck, lint, tests, migration check

6. Conditional filter / guard & rate-limiting support
   - Acceptance: guard module + rate limit enforcement
   - Verification: typecheck, lint, tests

7. Webhook HMAC signature verification & test-event sender on /org/webhooks
   - Acceptance: verify HMAC on incoming; send test event from UI
   - Verification: typecheck, lint, tests

8. Workspace/environment variables & secrets management
   - Acceptance: CRUD env vars/secrets scoped to workspace
   - Verification: typecheck, lint, tests

9. Role-Based Access Control (Admin/Editor/Viewer) & mutation/run audit log
   - Acceptance: role checks on mutations; audit log entries
   - Verification: typecheck, lint, tests

10. Persistent agent memory, tool permission boundaries, and /api/mcp tool/resource expansion
    - Acceptance: agent memory persists; per-tool permissions; MCP exposes scenario/datastore ops
    - Verification: typecheck, lint, tests
" 