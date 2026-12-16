# Account erasure implementation gate — 2026-12-15

Status: **blocked pending a reviewed retention/anonymization migration**. This document is a technical safety gate, not evidence that account deletion is implemented.

## Current verified blockers

The Drizzle schema contains user references that intentionally use restrictive deletion semantics. Examples include:

- `lgs_audit_events.actor_user_id` (required, `ON DELETE RESTRICT`): the governance ledger is intended to remain append-only.
- `collaborators.id` (primary key referencing `user.id` with `ON DELETE RESTRICT`): deleting the account may break collaborator identity and dependent contribution/acceptance records.
- `collaboration_grants.granted_by`, `collaboration_migrations.requested_by`, and `collaboration_promotions.requested_by` (required user references with `ON DELETE RESTRICT`).
- Nullable `revoked_by`, `authorized_by`, `applied_by`, `promoted_by`, `verified_by`, and `collaboration_events.actor_user_id` also use restrictive references in the current schema.

Enabling Better Auth's hard-delete option before resolving these constraints can make account deletion fail after the user has confirmed the request. Broadly changing all foreign keys to cascade would also destroy governance provenance and is not an acceptable shortcut.

## Required implementation sequence

1. Inventory every foreign key into `public.user`, `collaborators`, and user-authored community/research records from the applied database schema, not only the Drizzle declaration.
2. Define a data-retention matrix: delete private authentication material and sessions; anonymize public display identity where required; preserve legally/operationally required immutable audit evidence with a non-identifying principal reference; retain authored work only under a documented retention/consent rule.
3. Add a forward-only SQL migration that makes the required references compatible with the approved policy. Do not rewrite historical audit hashes or remove append-only triggers to make deletion pass.
4. Implement an idempotent, authenticated erasure workflow with same-origin protection, explicit confirmation, recent-authentication or email verification, transaction boundaries, and an auditable outcome that does not retain the erased email or other unnecessary PII.
5. Test a user with no dependent records and users with forum posts, replies, reports, research proposals, ORCID links, membership history, HCU runs, collaboration grants, and governance events. Verify replay, retries, and partial failure.
6. Verify session revocation, login denial, uniqueness of the erased email for future registration, public profile removal/anonymization, export availability before deletion, and that immutable evidence remains verifiable.
7. Enable the user-facing deletion control only after the migration and integration tests pass against PostgreSQL.

## Current interface boundary

The new `/ajustes` page permits a signed-in user to update their display name. It deliberately does not offer a hard-delete button until the constraints above have a tested policy. Password recovery screens are wired to Better Auth, and successful password reset is configured to revoke existing sessions; delivery still depends on valid production mail configuration.

## Acceptance criteria

- A deletion request cannot target another user or be submitted cross-origin.
- A request is confirmed through a fresh session, valid credential, or expiring email token.
- Repeating the same request is safe and does not create duplicate erasure events.
- Personal identifiers are removed from active profile/auth surfaces and public indexes.
- Immutable ledger records remain append-only and cryptographically consistent.
- Tests prove the behavior against the real PostgreSQL schema before the UI is enabled.
- Production status remains unverified until a deployment and end-to-end evidence record are attached.
