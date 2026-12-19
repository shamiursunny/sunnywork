# Sunnywork Legal, Privacy & Responsible AI Framework

**Status:** Phase 1 foundations — draft for review  
**Prepared:** 19 December 2026  
**Repository baseline reviewed:** `main` at `3c65a30b14cfd3c7957f92a4ffaec1217b634e62`  
**Scope:** Documentation and evidence mapping only. No production code, database, hosting configuration or customer data was changed.

## Purpose

This directory records the legal and operational questions that Sunnywork must resolve before making compliance claims or implementing privacy and AI-governance controls. It is an engineering compliance programme, not a legal opinion, certification, audit report or guarantee of compliance.

## Documents

- [Legal register](./LEGAL_REGISTER.md) — jurisdictional laws, commencement notes, applicability triggers and official sources.
- [Data inventory](./DATA_INVENTORY.md) — provisional inventory grounded in the inspected repository files and migrations.
- [Data-flow map](./DATA_FLOW_MAP.md) — observed and still-unverified data flows.
- [Open decisions](./OPEN_DECISIONS.md) — facts the owner must confirm before legal classification or product changes.\n- [Privacy request workflow](./PRIVACY_REQUEST_WORKFLOW.md) — current intake scope, manual fulfilment and known limitations.
- [Phase status](./IMPLEMENTATION_STATUS.md) — scope, evidence and outstanding work.

## Important interpretation rules

1. A law appearing in the register does not mean it applies to Sunnywork. Applicability depends on the contracting entity, establishment, user/customer locations, targeting, data-subject locations, processing purpose, product role and statutory thresholds.
2. Distinguish Sunnywork's role for each activity. It may act as controller/business for account, security and billing administration, and as processor/service provider for customer-directed workflow content. This must be confirmed contractually and technically.
3. Do not describe a control as implemented merely because a policy says it exists. Verify code, configuration, operational procedures and evidence.
4. Do not infer hosting region, provider retention, subprocessors, backup deletion, encryption at rest, data residency or incident-notification capability from source code alone.
5. No production changes or schema migrations are part of Phase 1.

## Review and maintenance

Review this register at least quarterly and whenever Sunnywork changes markets, subprocessors, AI providers, data categories, product features, hosting architecture or legal entity. Record the reviewer, date, evidence and decision in the compliance changelog.

**Legal review required:** Have qualified counsel review the contracting entity, customer terms, privacy notice, role allocation, transfer mechanisms, statutory applicability and any launch into a new jurisdiction before representing Sunnywork as legally compliant.
