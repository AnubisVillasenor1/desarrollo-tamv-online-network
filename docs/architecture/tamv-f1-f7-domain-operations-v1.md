# TAMV F1–F7 Domain Operations v1

**Implementation status: partial, code committed, automated execution not yet confirmed.**

This document describes the authenticated HTTP adapter at `POST /api/v1/federation/domains/{code}/operations`. It complements, rather than replaces, the durable node/job runtime in `lib/federation/heptafederation-runtime.ts`.

## Security envelope

- Requires an authenticated TAMV session and same-origin request validation.
- Applies a per-route rate limit and rejects bodies over 16 KiB.
- Uses strict Zod contracts; unknown fields are rejected.
- Returns `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
- The route does not accept caller-supplied role authority. F2 evaluates the role supplied by the server-side authenticated session.
- F5 inference is rejected here. It must use `POST /api/v1/federation/isabella/chat`, which applies consent and M.U.O. governance.
- Successful and rejected domain operations append privacy-minimized receipts to the existing federated event chain: actor, operation, request/result SHA-256 digests, outcome and chain receipt. Raw request/result bodies are not stored. If the ledger cannot commit, the route returns 503 rather than claiming an audited result. Invalid JSON rejected by the shared body parser is rejected before domain execution.
- The endpoint does not claim actual compute execution, knowledge indexing, payment settlement, cryptographic identity verification or production readiness.

## Operation matrix

| Domain | Operation | Actual behavior | Explicit boundary |
|---|---|---|---|
| F1 | `credential.inspect` | Validates credential metadata and hashes the sorted claim labels. | Does not verify issuer signature, subject identity, expiry or revocation. |
| F2 | `policy.evaluate` | Evaluates the versioned baseline role/action/visibility rules; defaults unknown roles to anonymous. | Not a substitute for the full institutional policy engine or per-resource authorization. |
| F3 | `compute.plan` | Validates CPU, memory, timeout and network mode; marks requests outside the interactive budget for an elevated pool. | Does not launch a container, allocate a GPU or enforce infrastructure quotas. |
| F4 | `knowledge.digest` | Calculates SHA-256 for supplied text and checks an optional declared digest. | Does not fetch the URL, verify source authenticity or write to an index. |
| F5 | `inference.enqueue` | Always rejects this generic path with `F5_GOVERNED_ROUTE_REQUIRED`. | No bypass of consent or M.U.O. |
| F6 | `economy.quote` | Calculates a fee and total in integer minor currency units, with upward rounding. | Quote only; no wallet, transfer, settlement or ledger mutation. |
| F7 | `interaction.validate` | Validates an event envelope, checks a bounded time window and hashes its payload. | Does not persist the raw analytics event or claim user consent for tracking; only the operation receipt is persisted. |

## Append-only audit and verification

Successful and rejected domain operations append privacy-minimized receipts to the existing federated event chain: actor, operation, request/result SHA-256 digests, outcome and chain receipt. Raw request/result bodies are not stored. If the ledger cannot commit, the route returns 503 rather than claiming an audited result.

Administrators can verify the chain for any domain through `GET /api/v1/federation/domains/{code}/audit/verify`. It checks sequence continuity, payload digests, previous-digest links, event digests and the stored head. It returns `200` when valid and `409` when integrity verification detects a mismatch. To avoid unbounded synchronous scans, the HTTP verifier caps itself at 50,000 events and returns `413` above that threshold; larger ledgers require an offline verification job. The route is read-only, session-authenticated, admin-only and rate-limited. Verification is meaningful only against the database state and permissions actually used; it does not prove that a privileged database operator could never rewrite both the ledger and its head.

## Request examples

F2 evaluates the identity established by the session, not a role in the JSON body:

```http
POST /api/v1/federation/domains/F2/operations
Content-Type: application/json

{
  "operation": "policy.evaluate",
  "action": "manage.federation",
  "resourceVisibility": "restricted"
}
```

F4 checks the submitted content hash locally:

```json
{
  "operation": "knowledge.digest",
  "documentId": "doc:sample",
  "sourceUri": "https://example.org/document",
  "mediaType": "text/plain",
  "content": "Evidence text",
  "declaredSha256": "<optional-lowercase-sha256>"
}
```

F5 requests must be sent to the dedicated governed Isabella route and must satisfy its own request contract.

## Verification commands

```bash
node --experimental-strip-types --test tests/federation-domain-operations.test.mjs tests/federation-domain-route-contract.test.mjs tests/federation-event-ledger.test.mjs
pnpm typecheck
pnpm test
```

These commands are prescribed checks, not claims that they have already passed. Run them on the final commit and require successful CI before merge.

## Next implementation gates

1. Replace the baseline F2 rules with a versioned policy adapter that consumes authoritative resource policy and records decision evidence.
2. Implement F1 signature, issuer trust, expiry and revocation checks against a canonical credential store.
3. Connect F3 plans to actual isolated execution pools and enforce quotas at the scheduler boundary.
4. Add F4 provenance verification and durable index writes through a transactional outbox.
5. Keep F5 exclusively behind consent/M.U.O. and add a PostgreSQL + live-node end-to-end test.
6. Implement F6 idempotent quote records and settlement only after wallet, authorization, reconciliation and ledger invariants are specified. The current audit receipt is not a financial ledger.
7. Implement F7 consent-aware event retention, redaction and durable storage.
