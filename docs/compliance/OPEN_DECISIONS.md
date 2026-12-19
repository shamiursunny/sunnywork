# Open owner decisions and evidence requests

**Purpose:** Resolve business facts that cannot responsibly be inferred from repository code.  
**Last reviewed:** 19 December 2026

| ID | Decision / fact needed | Why it matters | Current status |
|---|---|---|---|
| D-01 | Exact contracting legal person/entity, registered address and governing law | Privacy controller identity, terms, regulator jurisdiction and contracts | Not confirmed |
| D-02 | Current and planned customer/user markets; any targeted marketing or local sales | Territorial scope and consumer rules | Not confirmed |
| D-03 | Whether minors may create accounts or use public AI/chat features | Age safeguards and child-data rules | Not confirmed |
| D-04 | Whether customers use Sunnywork for employment, lending, housing, healthcare, education, insurance or public-benefit decisions | High-impact / consequential decision rules | Not confirmed |
| D-05 | Complete active provider list: hosting, database, auth, AI, payments, email, analytics, monitoring and support | Subprocessor disclosure, transfers and contracts | Partially visible in source; active production configuration unverified |
| D-06 | Vercel and Neon production region(s), backups and log retention | Data residency, international transfers and retention | Not verified |
| D-07 | Customer content categories allowed or prohibited, including sensitive, health, biometric, financial and children’s data | Risk classification and product safeguards | Not confirmed |
| D-08 | Whether any configured AI provider uses customer prompts/outputs for model training or retains them for abuse monitoring | Transparency, contractual promises and lawful processing | Not verified |
| D-09 | Required retention periods for account, sessions, workspace, execution logs, audit logs, invoices and backups | Storage limitation and deletion design | Not confirmed |
| D-10 | Who receives privacy requests and security reports, and who is responsible for response | Rights and incident procedures | Contact email appears in current privacy/security pages; operational owner/backup not documented |
| D-11 | Whether customers need a DPA, SCCs or other transfer terms and who signs them | Processor contracts and international transfers | Not confirmed |
| D-12 | Whether Sunnywork is marketed as a conversational AI service or only automation infrastructure with AI integrations | AI Act / Colorado conversational AI classification | Product/legal classification required |
| D-13 | Confirm the upstream model and contractual provider behind Maia/Pollinations, including region, retention, training and subprocessors | AI transparency, data transfers and provider risk | Not verified |
| D-14 | Confirm which customer AI use cases are permitted, including consequential decisions and use involving minors or sensitive data | AI risk classification and product restrictions | Not confirmed |
| D-15 | Confirm whether customer-facing AI disclosures and human-approval gates are required for current workflows | Transparency, oversight and downstream action risk | Product/legal review required |
| D-16 | Name primary and backup security/privacy incident responders and verify the published contact mailbox is monitored | Incident response and statutory/customer notifications | Not confirmed |
| D-17 | Confirm whether provider contracts permit processing of customer data and define retention, training, deletion and incident reporting | Controller/processor obligations and provider risk | Not verified |

## Deployment/domain note

The owner confirms that `sunnywork.shamiur.com` is their domain and that the live deployment is working. A read-only Vercel API response reported a pending TXT verification challenge for the domain. This does not establish that the public site is down or that ownership is disputed. No DNS or domain reassignment is required for this documentation close-out; investigate the dashboard/API discrepancy separately only if it affects service or the owner requests it.

## Evidence required before remaining programme work

1. Confirm the legal entity and contracting details.
2. Provide intended countries/regions for launch and customer acquisition.
3. Confirm whether minors are permitted and whether consequential decisions are in scope.
4. Supply the active provider list and contract/DPA links; do not share API keys or passwords.
5. Confirm data retention and deletion expectations, including invoices and security logs.
6. Decide whether sensitive or regulated data is prohibited, restricted or supported.
7. Confirm the customer-facing AI product claims and intended purpose.
8. Confirm AI provider/model contracts, data-processing locations, training settings and deletion terms.
9. Name incident-response owners and verify emergency contact channels.
10. Approve interim customer-use restrictions and determine whether product-level human approval controls are required.

No personal data, production database contents, API credentials or secret values should be pasted into this document or a public issue.
