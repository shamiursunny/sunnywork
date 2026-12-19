# Sunnywork Legal, Privacy & Responsible AI Framework

**Status:** Phase 1 and Phase 2 source changes and Phase 3–4 governance documentation merged; operational and owner-dependent controls remain open  
**Prepared:** 19 December 2026  
**Repository baseline reviewed:** `main` at `394b6b1874f6bc89c39c321da79c2a005007d0e6`  
**Scope:** Phase 2 application changes and migration are merged to source; migration SQL tests now run in ephemeral PGlite during CI. Phase 3–4 governance documents are merged to source. The migration has not been applied to Neon, and no production deployment of the Phase 2 merge was found in the Vercel deployment records reviewed. No Vercel settings, secrets, DNS or customer data were changed.

## Purpose

This directory records the legal and operational questions that Sunnywork must resolve before making compliance claims or implementing privacy and AI-governance controls. It is an engineering compliance programme, not a legal opinion, certification, audit report or guarantee of compliance.

## Documents

- [Legal register](./LEGAL_REGISTER.md) — jurisdictional laws, commencement notes, applicability triggers and official sources.
- [Data inventory](./DATA_INVENTORY.md) — provisional inventory grounded in the inspected repository files and migrations.
- [Data-flow map](./DATA_FLOW_MAP.md) — observed and still-unverified data flows.
- [Open decisions](./OPEN_DECISIONS.md) — facts the owner must confirm before legal classification or product changes.
- [Privacy request workflow](./PRIVACY_REQUEST_WORKFLOW.md) — current intake, admin review and manual fulfilment limits.
- [AI system inventory](./AI_SYSTEM_INVENTORY.md) — source-derived AI features and data flows.
- [AI use policy](./AI_USE_POLICY.md) — interim responsible-use baseline pending owner/legal approval.
- [AI provider register](./AI_PROVIDER_REGISTER.md) — known provider paths and evidence checklist.
- [AI human oversight](./AI_HUMAN_OVERSIGHT.md) — current gaps and required review safeguards.
- [Security incident response](./SECURITY_INCIDENT_RESPONSE.md) — proposed incident runbook.
- [Security control register](./SECURITY_CONTROL_REGISTER.md) — observed code controls and verification backlog.
- [Phase status](./IMPLEMENTATION_STATUS.md) — scope, evidence and outstanding work.
- [Change log](./CHANGELOG.md) — dated source changes and verification evidence.

## Important interpretation rules

1. A law appearing in the register does not mean it applies to Sunnywork. Applicability depends on the contracting entity, establishment, user/customer locations, targeting, data-subject locations, processing purpose, product role and statutory thresholds.
2. Distinguish Sunnywork's role for each activity. It may act as controller/business for account, security and billing administration, and as processor/service provider for customer-directed workflow content. This must be confirmed contractually and technically.
3. Do not describe a control as implemented merely because a policy says it exists. Verify code, configuration, operational procedures and evidence.
4. Do not infer hosting region, provider retention, subprocessors, backup deletion, encryption at rest, data residency or incident-notification capability from source code alone.
5. Phase 2 source changes include a database migration; it remains unapplied to production Neon pending separate approval.

## Review and maintenance

Review this register at least quarterly and whenever Sunnywork changes markets, subprocessors, AI providers, data categories, product features, hosting architecture or legal entity. Record the reviewer, date, evidence and decision in the compliance changelog.

**Legal review required:** Have qualified counsel review the contracting entity, customer terms, privacy notice, role allocation, transfer mechanisms, statutory applicability and any launch into a new jurisdiction before representing Sunnywork as legally compliant.
