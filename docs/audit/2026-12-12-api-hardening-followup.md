# API security follow-up — TAMV / Isabella ML

**Review date:** 2026-12-12 (repository activity may be timestamped in UTC as 2026-12-13)  
**Baseline supplied for review:** `eeb9de09bdc7811295248ada447f28d2ccf3738c`  
**Working branch:** `v0/harden-evolution-engine-inputs`  
**Scope:** bounded request-body readers, privileged Isabella ML routes, training-consent evidence, CI/deployment evidence.

## Executive status

The source files at the reviewed branch already used `readLimitedText` in LGS audit ingestion and Isabella ML JSON parsing. The original two high-level observations about unbounded `request.text()` therefore do not describe the current branch snapshot. Follow-up review found a narrower robustness gap: a stream cancellation failure could change an established size violation into an unreadable-body result; declared invalid/oversized lengths were also rejected without best-effort body cancellation.

The follow-up hardens that helper and adds regression tests. It also closes the ML training consent gap at the API contract level: training now requires a server-side grant that matches the exact canonical dataset hash, territory, dataset identifier, purpose, active status and validity window. Three privileged ML routes now use the shared PostgreSQL-backed rate limiter with separate scopes.

**No claim is made that the full test suite, typecheck, production build, migration application, or staging tests passed after these changes.** The new changes were committed through the GitHub contents API; this environment did not execute `pnpm test` or `pnpm build` locally. The branch should remain unmerged until CI runs against its current head and all required checks are green.

## Changes in this follow-up

### 1. Request-body limits

File: `lib/http/read-limited-text.ts`

- Validates the configured byte limit.
- Rejects malformed and unsafe `Content-Length` values.
- Best-effort cancels the request body for malformed or oversized declared lengths.
- Preserves `too_large` classification when stream cancellation fails.
- Protects reader lock release from masking the original outcome.

Regression tests in `tests/request-body-limits.test.mjs` cover UTF-8 byte counting, streaming overflow, declared length checks, unsafe integer lengths, invalid configured limits and cancellation failure.

### 2. Verifiable ML training consent

Files:
- `migrations/0031_isabella_ml_training_consents.sql`
- `lib/isabella/native-ml.ts`
- `app/api/v1/isabella/ml/train/route.ts`
- `tests/isabella-native-ml.test.mjs`
- `tests/isabella-native-ml-api-contract.test.mjs`

The canonical dataset hash is now reusable through `hashNativeMLDataset`. Before running the training algorithm, the route requires an active database grant matching `consentRef`, `territoryId`, `datasetId`, the exact dataset SHA-256 and `purpose=model_training`, with a non-expired grant and no revocation. Otherwise the route returns `403 TRAINING_CONSENT_NOT_VERIFIED`.

The grant table records a hash of the external consent evidence, the verifier identifier, scope, grant time, optional expiry and revocation state. No public endpoint creates grants. The operator workflow that verifies the underlying evidence and provisions grants must itself be access-controlled and audited. This change prevents a caller-supplied string from being treated as consent, but it does not independently prove that the off-database evidence or the human verifier is genuine.

### 3. Privileged ML rate limiting

Routes:
- `POST /api/v1/isabella/ml/train`: 6 requests/minute.
- `POST /api/v1/isabella/ml/models/:id/approve`: 12 requests/minute.
- `POST /api/v1/isabella/ml/predict`: 60 requests/minute.

The routes use `enforcePublicRateLimit`, backed by the existing shared PostgreSQL rate-limit store and separated by scope. In production, invalid limiter configuration or storage failure returns a fail-closed response. These are IP/request-identity buckets; infrastructure-level per-token quotas and concurrency limits should remain in place as a second layer.

### 4. Documentation

The ML runtime guide and database migration guide document the new consent contract and the requirement to apply migration 0031 through the repository's digest-verified migration procedure.

## Verification matrix

| Check | Current evidence |
|---|---|
| Static source inspection | Performed on the target branch |
| New request-body regression tests | Added; not executed in this environment |
| Dataset-hash unit test | Added; not executed in this environment |
| ML consent route contract tests | Added/updated; not executed in this environment |
| Full `pnpm test` | Not executed after changes |
| TypeScript typecheck | Not executed after changes |
| Production build | Not executed after changes |
| Migration plan/application | Not executed; no database was modified |
| Production endpoint tests | Not performed |
| CI on the final branch head | Must be checked before merge |
| Vercel deployment | Preview/deployment status must be confirmed for the final branch head |

## Remaining release gates

1. Run the full CI matrix against the final branch head and resolve failures from actual logs; do not infer their cause from a failed badge alone.
2. Confirm that the new migration is pending in the intended staging database, review its digest and target identity, rehearse restore, then apply using the documented guarded procedure.
3. Implement and audit the trusted consent-grant provisioning workflow. Test matching grant, missing grant, wrong territory, wrong dataset ID, wrong dataset hash, wrong purpose, expired grant, withdrawn/revoked grant and database outage.
4. Test rate-limit enforcement across multiple serverless instances and verify `TAMV_RATE_LIMIT_SALT` and the PostgreSQL counter table in every production environment.
5. Run staging integration tests for ML train/review/predict, including authorization failures, duplicate model IDs, transaction rollback, concurrency, audit evidence and model approval state.
6. Keep training candidates non-deployable until human review and the remaining CROWN/governance controls pass.

## Decision

The code now has stronger request-size handling, an enforceable consent lookup and shared rate limits for privileged ML routes. This is an implementation improvement, not a production certification. The migration is not confirmed applied, no new suite execution has been evidenced, and production deployment remains blocked pending green CI and staging validation.

## CI snapshot after opening the focused PR

GitHub Actions was triggered for the focused branch, but several checks reported `failure` while the connector returned no step summaries and the job-log downloads returned `BlobNotFound`. A rerun of failed jobs reproduced the reported failure state without actionable logs. `Meticulous Tests` reported success; the Vercel status remained pending at the last check. The base commit also has failed diagnostic checks, so current evidence does not establish whether the failures are caused by these code changes, the runner/workflow setup, or pre-existing repository conditions.

Treat CI as **unverified/blocked**, not passed. Obtain usable logs from GitHub Actions, run the relevant commands on the exact PR head, and only then classify the failures. No production deployment or database migration was performed.
