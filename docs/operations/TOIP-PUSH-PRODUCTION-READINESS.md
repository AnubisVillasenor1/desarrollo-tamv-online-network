# TOIP + Web Push production activation

**Fail-closed policy:** do not enable production persistence or push delivery until the database migration, secrets, and verification checks are complete. Never commit secret values or put them in client-side `NEXT_PUBLIC_*` variables.

## 1. Preflight

Run in a trusted environment with the intended environment variables loaded:

```bash
node --experimental-strip-types scripts/check-production-secrets.mjs
```

The command reports only variable names and shape/readiness; it never prints values. It exits non-zero when any required value is missing or malformed.

- `TOIP_LOG_SEED_B64`: canonical Base64 encoding of exactly 32 cryptographically random bytes.
- `TAMV_VAPID_PUBLIC_KEY`: base64url-encoded uncompressed P-256 public point (65 bytes, first byte `0x04`).
- `TAMV_VAPID_PRIVATE_KEY`: base64url-encoded P-256 private scalar (32 bytes).
- `TAMV_VAPID_SUBJECT`: operator contact beginning with `mailto:` or an HTTPS URL.

The preflight checks encoding and shape, not cryptographic key-pair correspondence or successful browser delivery. A successful result is necessary, not sufficient, for production readiness.

## 2. TOIP persistence migration

The TOIP provenance tables live in `migrations/0066_toip_provenance_log.sql`. It shares sequence `0066` with `0066_toip_issuer_key_lifecycle.sql`; this legacy pair is documented in `scripts/db-migration-contract.mjs` and `docs/operations/migrations-0066-collision.md`. Keep both filenames immutable and verify each checksum against the existing migration ledger before applying. Do not renumber, duplicate (no second `0068_*` copy) or overwrite either file.

Before production:
1. Verify the migration's checksum and SQL against the release commit.
2. Back up PostgreSQL and apply the migration first in an isolated staging database.
3. Run the repository migration preflight and TOIP PostgreSQL integration tests against that isolated database.
4. Confirm idempotency/uniqueness constraints and verify invalid signatures do not persist.
5. Apply through the approved migration runner to production only after review and a tested rollback/restore plan.

Do not create a substitute schema from this runbook. If the release migration is unavailable, stop and recover the exact release artifact.

## 3. Vercel environment variables

Set the four variables above in the intended Vercel project and explicitly select the required environments (Production and Preview only where desired). Use Vercel's encrypted environment-variable UI or an authorized secret-management workflow. Do not paste secret values into GitHub, issue comments, logs, or chat.

After changing environment variables, create a new deployment so the runtime receives the updated values. Verify `/api/v1/toip/health` and `/api/push/status` without disclosing configuration values. Expected state:
- TOIP health reports ready only after the required persistence/configuration checks pass.
- Push status reports ready only after VAPID shape checks pass.
- Otherwise the API remains fail-closed and must not claim the feature is active.

## 4. Release evidence

Record the Git commit SHA, migration checksum, deployment ID, status responses, test results, and operator/time of activation. Do not label the capability `PRODUCTION` based solely on a successful build or a deployment marked Ready.
