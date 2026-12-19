# Privacy request workflow — operational procedure

**Status:** Authenticated intake, requester-scoped history and admin review are implemented in source. Migration `0009_privacy_requests.sql` has been applied to the active Neon production branch and the matching Vercel application deployment is `READY`. Fulfilment, identity checks and requester communications remain manual.

## Scope

The account settings workflow allows an authenticated user to submit and review their own privacy request records. Supported request categories are access, export, rectification, erasure, restriction, objection and other.

## Application safeguards

- Every operation uses the existing authenticated server-function middleware.
- The user ID is obtained from the verified server context, never from client input.
- Request history is queried with the authenticated user ID; the admin queue is separately protected by the existing server-side admin access check.
- Request type is allow-listed; additional details are trimmed and limited to 2,000 characters.
- A server-side pre-insert check limits each account to five open requests in ordinary sequential use. It is not an atomic concurrency limit or general rate limiter.
- Admin status updates are limited to pending/in-review records. Fulfilled and declined requests cannot be reopened through the current update function.
- Submission and review attempt to write audit events. The existing audit helper suppresses write failures, so audit records are best-effort and not guaranteed evidence.
- Request records are not visible to other users through the requester history function.
- No request is automatically marked fulfilled and no data is automatically erased by this intake feature.

## Production migration evidence

- Migration `0009_privacy_requests.sql` was rehearsed on an isolated Neon branch before production application.
- A manual snapshot was captured immediately before application: `snap-bold-paper-a1bcb050`.
- Post-application schema inspection confirmed the table, index, check constraints and foreign keys.
- The new table contained zero requests at verification time.
- Snapshot restoration has not been tested. Do not treat snapshot creation alone as proof of a tested recovery procedure.

## Manual fulfilment procedure

1. **Acknowledge receipt:** record the request ID, received timestamp, request category and acknowledgement date. Contact the requester using the verified account email or the approved privacy mailbox. Do not promise a deadline until the applicable law and controller/processor role are confirmed.
2. **Verify identity proportionately:** use the authenticated account context and request risk. If additional verification is needed, request only the minimum information and use a trusted channel. Never ask for passwords, session tokens or API keys.
3. **Determine scope:** identify relevant account, authentication, workspace, execution, billing, audit, support, provider and backup records. Record systems searched and any unavailable systems.
4. **Assess legal basis and exceptions:** determine the applicable jurisdiction, response period, lawful retention grounds, third-party rights and any permitted refusal or restriction. Escalate uncertain or high-risk decisions to qualified counsel.
5. **Perform the approved action:** export, correct, restrict, object to or erase data only after documenting the approved scope and verifying the impact. Coordinate processor/provider actions under the applicable contract.
6. **Verify outcome:** record what was changed, exported, retained or not changed; the systems and providers checked; verification evidence; and any exceptions.
7. **Communicate outcome:** send a clear response describing the action, relevant limitations, retained data and available review/complaint route where required.
8. **Close the record:** set the admin status only after the operational action and requester communication are complete. A “fulfilled” label is an operator-entered workflow status, not independent proof of legal compliance.

## Evidence record template

Maintain a restricted-access case record outside the free-text request field. Do not place unnecessary personal data or secrets in GitHub, public issues or general logs.

| Field | Required record |
|---|---|
| Request ID | Internal privacy request ID |
| Received / acknowledged | Timestamp, timezone and acknowledgement method |
| Requester verification | Method, date and result; avoid retaining excess identity documents |
| Applicable scope | Jurisdiction, controller/processor role and request type |
| Deadline assessment | Applicable deadline, start date, extension/exception and rationale |
| Systems checked | Data stores, providers, logs and backups checked |
| Decision | Approved, partially approved, declined or clarification requested; rationale |
| Actions | Export/correction/restriction/deletion performed, by whom and when |
| Retention exceptions | Data retained, legal basis, access restriction and review/expiry date |
| Provider actions | Provider ticket/reference, response and verification |
| Requester response | Date, channel, summary and delivery evidence |
| Reviewer | Named reviewer and approval date |
| Closure | Final status and evidence reference |

## Requester communication templates

**Receipt acknowledgement**

> We have received privacy request [request ID] on [date]. We are reviewing your request and may contact you if proportionate identity verification or clarification is required. This acknowledgement does not mean the requested action has been completed. We will respond within the period applicable to your request and jurisdiction, subject to any lawful extension.

**Outcome response**

> We have completed our review of privacy request [request ID]. Our outcome is [outcome]. The actions taken were [concise description]. The following data may remain for [reason and applicable review/retention period]: [description]. If you believe this response is incomplete, contact [approved privacy contact] and refer to [request ID].

These are drafting aids, not jurisdiction-specific legal notices. Confirm the deadline, extension language, contact and complaint route before sending.

## Existing account controls and limitations

- Workspace download is not necessarily a complete copy of all personal data held by Sunnywork or its processors.
- Erasing a workspace snapshot does not delete the Better Auth identity, authentication sessions, billing records, audit logs, provider-side records or backups.
- Billing invoices/records may be subject to separate legal retention obligations.
- The UI must not represent these controls as full account deletion or complete fulfilment of a data-subject request.

## Retention and communications

No retention period is set in the privacy-request migration. No requester email/notification integration is implemented. Do not invent a response period or automatically delete request records until the legal entity, jurisdictional coverage, statutory deadlines, operational ownership and records-retention requirements are confirmed.

## Remaining dependencies

- Confirm legal entity, contact owner and jurisdictions.
- Approve identity verification, response deadlines and records-retention schedule.
- Confirm secure case-record location and authorised access.
- Validate export/deletion against all data stores, backups and subprocessors.
- Review the public privacy notice against confirmed entity, providers and markets.
