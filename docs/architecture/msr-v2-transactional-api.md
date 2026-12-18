# MSR v2 transactional API — implementation status

Date: 2026-12-01

## Implemented in this change set

- `POST /api/v2/msr/receipts/issue`: requires a Better Auth session and same-origin request; derives the principal from the authenticated session, never from caller-supplied identity headers; validates a bounded JSON request; canonicalizes the payload; rejects obvious personal-data/secret patterns; signs an `MSR-RECEIPT-V2` envelope with a server-only Ed25519 key; and stores the receipt, idempotency result, and outbox event in one PostgreSQL transaction.
- `GET /api/v2/msr/receipts/:id`: returns only a receipt owned by the authenticated principal in the default tenant.
- `POST /api/v2/msr/receipts/verify`: added in this change set; performs stateless cryptographic verification against the caller-supplied key manifest. It is not authoritative identity verification.
- Migration `0013_msr_v2_transactional.sql`: adds idempotency, receipt, and outbox tables after migrations `0011` and `0012`.
- Migration `0015_msr_gasless_checkpoints.sql`: adds local checkpoint batches, proof metadata, and fields for a possible later external anchor; the schema does not itself submit or verify an on-chain transaction.
- `POST/GET /api/v2/msr/checkpoints`: prepares local checkpoints and lists checkpoint batches for moderators.
- `GET /api/v2/msr/checkpoints/:id/proof`: validates the persisted receipt digest, stored leaf metadata, proof orientation, tree width, and local Merkle root.

## Idempotency contract

The database uniqueness boundary is:

`UNIQUE (tenant_id, principal_id, idempotency_scope, idempotency_key)`

The canonical request hash covers scope, operation, policy reference, and payload. Reusing the same idempotency key with a different request hash returns HTTP 409. A successful insert, receipt, outbox event, and cached response are committed together. If any insert/update fails, PostgreSQL rolls the transaction back. A retry after a completed request returns the stored response.

The current endpoint intentionally fixes `tenant_id = default`. It does not trust `x-tamv-tenant-id` or `x-tamv-principal-id` headers. This is single-tenant behavior, not a complete tenant authorization model.

## Trust and finality limitations

Without a configured policy registry, the endpoint signs a submission receipt, not an authorization decision. It sets `state = MANUAL_REVIEW`, reports `policy_evaluated = false`, and includes no checkpoint or Merkle proof. The caller-supplied policy digest is recorded as a reference only.

When `MSR_V2_POLICY_REGISTRY_FILE` points to a server-owned JSON registry (`schema = MSR-POLICY-REGISTRY-V2`) with the trusted key manifest and signed policies, issuance loads it in fail-closed mode, resolves the referenced policy by `policy_id` + exact version + digest (digest recomputed server-side), and evaluates it with `lib/msr/v2/policy.ts`. Any missing policy, duplicate version, digest mismatch, invalid registry, invalid/revoked signing key, expired/revoked/unsigned policy or `DENY` action prevents authorization. The receipt then records a signed `policy_evaluation` summary and uses `AUTHORIZED` only for `ALLOW`, `REJECTED` for `DENY`, and `MANUAL_REVIEW` for every other action. An `ALLOW` evaluation authorizes at most the policy decision; it still does not claim business execution, witness quorum, external anchoring or Merkle checkpoint inclusion. The registry has no database-backed CRUD, admin API or hot-rotation endpoint; updates are file replacements validated on each request. The `AUTHORIZED` state requires migration `0052_msr_receipts_authorized_state.sql`.

The receipt's `LOCAL_DURABLE` finality means the receipt is stored durably by this PostgreSQL transaction, not that it has been included in a Merkle checkpoint or witnessed by an independent node.

The receipt does not retain the submitted payload. It stores a digest and bounded metadata. The privacy scan is heuristic and must not be treated as a complete DLP control.

## Retention and operational readiness

`scripts/msr-retention.mjs` (`pnpm msr:retention`) is a one-shot, opt-in worker. It is **dry-run by default** and only deletes data with `--apply`, `DATABASE_URL` and an explicit `MSR_RETENTION_DAYS` window (1-3650 days). It removes completed idempotency responses and dispatched outbox rows older than that window. Receipt rows are retained unless `MSR_RETENTION_RECEIPT_DAYS` is also explicitly configured; even then, only receipts older than that window with no remaining non-expiring outbox row are deleted. Apply runs execute in one transaction and record cutoffs, counts and actor in `public.msr_retention_runs` (migration `0053_msr_retention_audit.sql`); no payloads are stored in the audit trail. Dry-runs use `BEGIN READ ONLY` and write nothing.

The worker is not a scheduler, does not define legal retention exceptions, does not implement subject access/export endpoints, and does not verify backups. Operators must approve retention periods, legal holds, backup retention and deletion handling before scheduling `--apply` against staging or production. Do not infer deletion or erasure from the presence of an expiry column.

The outbox dispatcher is implemented in `scripts/msr-outbox-dispatch.mjs` and requires a configured receiver; events remain pending until that worker runs with a sink configured.

## Required server configuration

Configure only in the server secret manager:

- `MSR_V2_CHAIN_ID`: stable identifier for the MSR deployment/chain.
- `MSR_V2_EXPECTED_CHAIN_ID`: optional server-side chain pin for the stateless verification endpoint; when empty, that endpoint does not enforce an expected chain ID.
- `MSR_V2_SIGNING_KEY_ID`: identifier for the Ed25519 signing key.
- `MSR_V2_SIGNING_PRIVATE_KEY`: Ed25519 private key in PEM PKCS#8 form; never expose it to the client or commit it.
- `MSR_V2_POLICY_REGISTRY_FILE`: optional server-owned JSON registry with the trusted key manifest and signed policies (see `lib/msr/v2/policy-registry.ts`). Empty keeps legacy `MANUAL_REVIEW` behavior.
- `MSR_RETENTION_DAYS` (and optional `MSR_RETENTION_RECEIPT_DAYS`, `MSR_RETENTION_ACTOR`): configuration for the opt-in retention worker; no values are enabled automatically.
- `DATABASE_URL` and the existing shared rate-limit settings.

The route returns HTTP 503 when signing configuration is absent or invalid. Do not generate a key on each serverless invocation; the configured key must remain stable across instances and rotations must be explicit.

## Not implemented / not claimed

- `GET /api/v2/msr/checkpoints/latest`: this separate alias is omitted; use the existing moderator-only checkpoint listing endpoint.
- A database-backed trusted policy CRUD/admin API, hot policy rotation API, or trusted server-side key registry for the standalone verify endpoint (verification still uses the caller-supplied manifest; policy issuance uses the server registry file when configured).
- Checkpoint signatures, independent witness nodes, m-of-n witness quorum, RFC 3161 timestamping, ML-DSA/SLH-DSA, and distributed consensus.
- Automatic CROWN/LATAMV policy evaluation or rollback of business operations beyond the opt-in MSR policy registry evaluation at receipt issuance.
- A true 50-request PostgreSQL concurrency integration test. Static contract tests do not prove database race behavior; run integration tests against a disposable PostgreSQL instance before production.
- A scheduled retention job, subject access/export endpoints, or legal-hold automation beyond the one-shot opt-in worker.
- Migration application or production deployment.

## Release gates

The current `lib/msr/v2/canonical.ts` explicitly describes its implementation as an RFC 8785 JCS subset and says formal conformance has not been established. Therefore, the receipt's `RFC8785-JCS` label must not be treated as formal standards certification until official vectors, edge cases (including invalid Unicode and non-plain objects), and cross-runtime reproducibility have been tested. This is a release gate for external academic or audit claims.

1. Run the repository migration plan and preflight; verify migrations 0013 and 0015 are pending and compatible with the target schema.
2. Apply only to a disposable/staging PostgreSQL database first.
3. Run typecheck, all tests, production build, and the 50-request concurrent integration test against that database.
4. Verify same-key/same-request replay, same-key/different-request conflict, rollback when outbox insertion fails, authenticated owner isolation, and key rotation.
5. Publish a trusted public-key manifest and independently verify an emitted receipt before describing it as publicly verifiable.
6. Add checkpoint signature verification and an operational outbox worker before describing this as a signed, externally witnessed Merkle ledger. Distributed blockchain claims also require independent operators, a chosen consensus protocol and failure/recovery evidence.

## Outbox delivery worker — hardening branch

A one-shot dispatcher is now implemented in `scripts/msr-outbox-dispatch.mjs` and exposed as `pnpm msr:outbox:dispatch`. Migration `0046_msr_outbox_delivery_leases.sql` adds lease timestamps and bounded error codes so stale claims can be recovered after a worker crash.

- The dispatcher is opt-in: without `MSR_OUTBOX_SINK_URL` and `MSR_OUTBOX_HMAC_SECRET`, it refuses to run.
- Sink URLs must use HTTPS and may not contain embedded credentials or fragments.
- Each event is sent with an HMAC-SHA-256 signature over `timestamp + "." + exact request body`, plus a stable `X-TAMV-Event-Id`.
- The receiver must verify the signature and deduplicate the event ID. Delivery is **at-least-once**, not exactly-once; a remote success followed by a local update failure can cause a retry.
- Failures use bounded diagnostics (HTTP status class, timeout or unreachable) rather than persisting response bodies or potentially sensitive remote errors.
- This worker does not make the endpoint a policy evaluator, does not create distributed consensus, and does not imply that any production sink is configured.
- Apply migration `0046_msr_outbox_delivery_leases.sql` only through the repository migration runner after reviewing the migration plan. Run the focused test `pnpm exec node --test tests/msr-outbox-dispatch.test.mjs` and full CI before enabling a scheduled worker.

Production activation remains blocked until a real receiver is provisioned, its HMAC verification and replay window are tested, migration `0046` is applied in staging, and delivery/recovery behavior is exercised against PostgreSQL.
