# Privacy request workflow — Phase 2

**Status:** Phase 2 intake and admin status review are merged to source. Fulfilment remains manual and is not automated.

## Scope

The account settings workflow allows an authenticated user to submit and review their own privacy request records. Supported request categories are access, export, rectification, erasure, restriction, objection and other.

## Safeguards

- Every operation uses the existing authenticated server-function middleware.
- The user ID is obtained from the verified server context, never from client input.
- Reads are scoped to the authenticated user's ID.
- Request type is allow-listed; additional details are limited to 2,000 characters.
- A server-side pre-insert check limits each account to five open requests in ordinary sequential use. It is not an atomic concurrency limit or general rate limiter.
- Submission attempts to write an event to the existing audit log. The current audit helper suppresses write failures, so this is best-effort logging, not guaranteed evidence of every submission.
- Request records are not visible to other users through these functions.
- No request is automatically marked fulfilled and no data is automatically erased by this intake feature. A status of “fulfilled” is an operator-entered workflow label, not proof that all applicable legal obligations or data-store actions have been completed.

## Manual fulfilment

An authorised Sunnywork admin can view the request queue and change a request to in review, fulfilled or declined. Reviewer identity and timestamp are stored; an audit event is attempted but may fail silently because the existing audit helper suppresses write failures. The admin panel does not send a response to the requester, perform an export or deletion, or establish that the request has been legally fulfilled. The operator must separately verify the requester as appropriate, determine applicable law and exceptions, identify relevant data stores and subprocessors, perform the action, retain evidence and communicate with the requester. Identity verification currently relies on the signed-in account session; no additional verification procedure is implemented.

## Existing account controls

The settings page already offers workspace JSON download and deletion of the saved workspace snapshot. These controls are narrower than a complete statutory access or erasure response:
- A workspace export is not necessarily a complete copy of all personal data held by Sunnywork or its processors.
- Erasing a workspace snapshot does not delete the Better Auth identity, authentication sessions, billing records, audit logs, provider-side records or backups.
- Billing invoices/records may be subject to separate legal retention obligations.
- The UI must not represent these controls as full account deletion or complete fulfilment of a data-subject request.

## Retention

No retention period is set in this migration. The legal entity, jurisdictional coverage, statutory deadlines, operational ownership and records-retention requirements are not yet confirmed. Define and approve a retention schedule before adding automated expiry or deletion.

## Outstanding work

- Owner confirms legal entity, contact and jurisdictions.
- Define request response SLAs by jurisdiction and request type.
- Add requester communications and a documented evidence record for each fulfilment decision.
- Add secure identity-verification and requester communication procedures.
- Map and test all data sources, backups and subprocessors before claiming completion.
- Add request lifecycle tests and database migration verification.
