# Security incident response plan

**Status:** Proposed operational runbook. Named responders, backup contacts, provider escalation paths and notification deadlines require owner approval.

## 1. Objectives

Provide a consistent response to suspected compromise, personal-data exposure, unauthorised access, malicious automation, credential leakage, service disruption or provider security incident affecting Sunnywork.

## 2. Roles to assign

The owner must name a primary incident lead and backup before this runbook is treated as operational. Assign technical containment, privacy/legal assessment, customer communications and evidence preservation responsibilities. Do not assume a role is staffed because it appears in this document.

## 3. Severity triage

- **Critical:** active compromise of production identity, database, privileged credentials or broad customer data; destructive activity; ongoing exfiltration; major service compromise.
- **High:** confirmed unauthorised access or disclosure affecting one or more customers, compromised admin access, exposed provider credentials, or a material vulnerability with credible exploitation.
- **Moderate:** contained security weakness, suspicious access attempt or limited exposure with no evidence of broader compromise.
- **Low:** isolated report or anomaly without evidence of compromise.

Escalate severity when facts are uncertain and the potential impact is substantial.

## 4. Response sequence

1. **Receive and record:** capture report source, time, affected service, reporter contact and initial facts. Avoid collecting unnecessary personal data.
2. **Triage:** determine affected accounts, systems, data categories, jurisdictions, likely impact, ongoing access and confidence level.
3. **Contain:** revoke or rotate exposed credentials, disable affected integrations or accounts, restrict access, isolate vulnerable components and preserve service where safe. Do not delete evidence.
4. **Preserve evidence:** record relevant timestamps, deployment/commit IDs, logs, access events, provider notices, affected data categories and actions taken. Store evidence with restricted access and integrity controls.
5. **Investigate and eradicate:** identify entry point, scope, persistence, affected records and third parties; patch, rotate, restore or remove malicious access.
6. **Assess legal duties:** with qualified counsel, identify controller/processor roles, affected individuals, regulators, customer contracts, jurisdictions and statutory notification triggers/deadlines. Do not apply one universal deadline to all incidents.
7. **Communicate:** issue accurate, approved messages to customers, affected individuals, providers and authorities where required. State known facts, impact, mitigation and next update; do not speculate.
8. **Recover:** restore from trusted sources, verify integrity, monitor for recurrence and confirm access controls.
9. **Review:** conduct a blameless post-incident review, record root cause, impact, decisions, notifications and corrective actions.

## 5. Immediate safeguards

- Never paste secrets or full personal records into public issues or chat.
- Rotate any credential suspected of exposure; verify revocation at the provider.
- Preserve logs and evidence before cleanup, subject to lawful retention and access controls.
- Coordinate provider incidents with the provider’s security contact and contract terms.
- Keep a decision log with timestamps and named decision-makers.

## 6. Notification and timing

No universal 72-hour deadline is adopted here. Notification duties depend on the applicable law, entity role, type of data, risk threshold and affected jurisdiction. The incident lead must obtain a jurisdiction-specific legal assessment promptly and record the basis for each notification or non-notification decision.

## 7. Contact and readiness gaps

The public security page currently directs reports to `shamiur.sunny@gmail.com`. The owner must confirm that this mailbox is monitored, assign a backup, define escalation coverage, confirm provider emergency contacts and test the process. No 24/7 response or formal incident-response certification is claimed.

## 8. Exercise and maintenance

Run a tabletop exercise at least annually and after material architecture/provider changes. Review this runbook quarterly. Record participants, scenario, findings, owners and closure evidence.
