# TAMV governance: ambiguous-write recovery contract v1

**Status:** reference state-machine code, acceptance tests and database schema are proposed; no live-database or external-system end-to-end verification is claimed.

## Research basis

- AWS Builders' Library, Making retries safe with idempotent APIs: request identity and mutation should be recorded atomically; same key/same intent can be retried safely, while a changed intent must be rejected. https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/
- AWS Well-Architected REL04-BP04: use idempotency tokens to make retries safe. https://docs.aws.amazon.com/wellarchitected/2024-06-27/framework/rel_prevent_interaction_failure_idempotent.html
- Stripe, Designing robust and predictable APIs with idempotency: when a successful response is lost, replay the prior result rather than repeat the side effect. https://stripe.com/blog/idempotency
- IETF RFC 9457: standard machine-readable HTTP problem details. https://www.rfc-editor.org/rfc/rfc9457

These sources support the design pattern, not a claim that TAMV already satisfies it.

## Contract

1. Every logical mutation has stable tenant_id, operation_name, idempotency_key and canonical request_digest.
2. The uniqueness scope is (tenant_id, operation_name, idempotency_key). Same key + same digest replays/reconciles; same key + different digest conflicts.
3. Operation row and matching audit event must commit in one database transaction. The migration uses a deferred constraint trigger to require an event matching the final operation version at commit.
4. A caller timeout is an observation, not proof of success or failure. A nonterminal existing record leads to reconciliation, never blind duplicate execution.
5. COMMITTED requires result_digest and committed_at; committed/rejected states are terminal.
6. Operation events are append-only at the database trigger level. Event hashes are application-computed; the schema does not independently recompute SHA-256.
7. For remote effects, database atomicity alone is insufficient. Use downstream idempotency or transactional outbox/inbox plus provider-side reconciliation.
8. Do not store credentials, raw personal data or sensitive payloads in evidence.
9. A hash chain is not a signature, trusted timestamp, external anchor or distributed consensus.

## States

PENDING -> IN_PROGRESS -> COMMITTED | REJECTED | RECONCILING | MANUAL_REVIEW
RECONCILING -> COMMITTED | REJECTED | MANUAL_REVIEW
PENDING -> REJECTED | MANUAL_REVIEW

MANUAL_REVIEW, COMMITTED and REJECTED are terminal in this contract. A governed operator resolution procedure for manual review remains future work.

## R1 — committed, acknowledgement lost

1. Submit a synthetic mutation with a new idempotency key.
2. Commit operation and result, then drop the response.
3. Retry the identical request with the same key.
4. Pass only if the original result is returned and no second side effect occurs.

## R2 — no durable commit

1. Submit a synthetic mutation and force rollback before commit.
2. Simulate a lost response to the caller.
3. Reconcile using the same idempotency key.
4. Verify no false COMMITTED receipt exists; permit one controlled retry under the same key.
5. Pass only if one final effect is committed and the event trail records no false success.

If a remote provider's result cannot be queried, the correct outcome is MANUAL_REVIEW, not a blind retry.

## Evidence fields

schema_version, operation_id, operation_version, tenant_id, operation_name, idempotency_key, request_digest, from_state, to_state, result_digest, previous_event_hash, event_hash, observed_at, actor_ref, trace_id, recovery_reason.

The reference helper in `lib/governance/ambiguous-write.ts` implements deterministic JSON canonicalization, SHA-256 request digests, replay classification, transition validation and event hashing. The read adapter in `lib/governance/operation-read.ts` now checks contiguous event versions, legal state transitions, predecessor-hash linkage, request-digest consistency and final result-digest consistency before returning a record. It still does **not** recompute each event hash from all persisted fields; v1 event hashing does not bind every database field, including `actor_ref`. Therefore this is corruption detection for sequence/linkage invariants, not an independent cryptographic witness or a production write API.

## Internal read API

- `GET /api/v1/governance/operations/{operation_id}`
- `GET /api/v1/governance/operations/by-idempotency-key/{key}?tenantId=...&operationName=...`
- Requires `Authorization: Bearer $TAMV_EVOLUTION_API_TOKEN` with at least 32 characters.
- Returns 503 when the token or `DATABASE_URL` is missing, when the read exceeds its budget, or when a ledger row fails validation.
- Returns 404 when no operation exists and 400 for malformed identifiers.
- Always sends `Cache-Control: no-store`.
- Read-only: the API does not create, transition or retry operations. It does not prove R1/R2 end-to-end behaviour by itself.

## Release gates

- Apply migration on disposable staging PostgreSQL and test transaction/constraint behavior.
- Test row-level security and least-privilege database grants.
- Exercise same-key/different-digest and concurrent requests under real transactions.
- Fault-inject R1/R2 through the actual mutation adapter and downstream provider.
- Run typecheck, full tests, production build, dependency/secret audit and backup/restore drill against the exact candidate commit.
- Keep this module implemented_unverified until the persistence adapter and fault-injection tests are executed and linked to evidence.
