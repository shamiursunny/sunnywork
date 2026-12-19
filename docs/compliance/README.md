# Sunnywork Legal, Privacy & Responsible AI Framework

**Status:** Documentation baseline consolidated on 19 December 2026. Phase 1–4 framework documents are present; application privacy intake and review controls are merged, migrated and deployed. Owner-dependent legal, provider, operational and security controls remain open.  
**Prepared / reviewed:** 19 December 2026  
**Repository baseline:** `main` at `93426277ab87062b47c8bf7b0b2e925847dee151`  
**Production application change:** PR #10 merge `28f127b698e234d79803b3d1059e1b5a6fb6c108`, deployment `dpl_Bf24GLpFWeZ5jregXaSS7drTsdom` (`READY`).  
**Production database change:** migration `0009_privacy_requests.sql` applied to the active Neon branch after isolated-branch rehearsal and a pre-migration snapshot.

## Purpose and assurance boundary

This directory is Sunnywork's working legal, privacy, responsible-AI and security documentation. It records current engineering evidence, legal screening, operational procedures and unresolved decisions. It is not a legal opinion, certification, independent audit, penetration-test report or guarantee of compliance.

The owner confirms that `sunnywork.shamiur.com` is their domain and that the live deployment is working. A Vercel project-domain API check separately returned `verified: false` with a pending TXT challenge. This administrative status discrepancy is recorded as a deferred technical follow-up; it does not override the owner's live-service confirmation. No DNS, domain assignment, environment variable, authentication setting or production deployment was changed as part of the documentation close-out.

## Documents

- [Legal register](./LEGAL_REGISTER.md) — jurisdictional laws, commencement notes, applicability triggers and primary sources.
- [Data inventory](./DATA_INVENTORY.md) — provisional inventory grounded in inspected repository files and migrations.
- [Data-flow map](./DATA_FLOW_MAP.md) — observed and still-unverified data flows.
- [Open decisions](./OPEN_DECISIONS.md) — business and operational facts that cannot responsibly be inferred from source code.
- [Privacy request workflow](./PRIVACY_REQUEST_WORKFLOW.md) — authenticated intake, admin review and manual fulfilment limits.
- [AI system inventory](./AI_SYSTEM_INVENTORY.md) — source-derived AI features and data flows.
- [AI use policy](./AI_USE_POLICY.md) — interim responsible-use baseline pending owner/legal approval.
- [AI provider register](./AI_PROVIDER_REGISTER.md) — known provider paths and evidence checklist.
- [AI human oversight](./AI_HUMAN_OVERSIGHT.md) — current gaps and required review safeguards.
- [Security incident response](./SECURITY_INCIDENT_RESPONSE.md) — proposed incident runbook.
- [Security control register](./SECURITY_CONTROL_REGISTER.md) — observed code controls and verification backlog.
- [Implementation status](./IMPLEMENTATION_STATUS.md) — completed work, evidence and outstanding dependencies.
- [Change log](./CHANGELOG.md) — dated source changes and verification evidence.

## Interpretation rules

1. A law appearing in the register does not mean it applies to Sunnywork. Applicability depends on the contracting entity, establishment, user/customer locations, targeting, data-subject locations, processing purpose, product role and statutory thresholds.
2. Assess Sunnywork's role per processing activity. It may act as controller/business for account, security and billing administration, and as processor/service provider for customer-directed workflow content. Confirm roles contractually and technically.
3. A policy statement is not proof that a control is implemented. Verify code, configuration, operational procedures and evidence.
4. Do not infer hosting region, provider retention, subprocessors, backup deletion, encryption at rest, data residency or incident-notification capability from source code alone.
5. Production migration and deployment evidence is recorded in the implementation status and change log. CI migration tests run against ephemeral PGlite and are not production database tests.
6. The privacy request feature records requests and admin review; it does not itself perform a complete account-wide export or erasure.

## Review and maintenance

Review at least quarterly and whenever Sunnywork changes markets, subprocessors, AI providers, data categories, product features, hosting architecture or legal entity. Record reviewer, date, evidence and decisions in the compliance change log.

**Legal review required:** Qualified counsel should review the contracting entity, customer terms, privacy notice, role allocation, transfer mechanisms, statutory applicability and any launch into a new jurisdiction before Sunnywork is represented as legally compliant.
