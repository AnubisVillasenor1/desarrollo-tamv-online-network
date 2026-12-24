# Documented migration sequence exception

## Historical gap: sequence 0054 (reconciled 2026-12-24)

The tracked migration chain runs 0000–0065 (69 files). Migrations
0051 (`0051_agent_sessions.sql`), 0052 (`0052_msr_receipts_authorized_state.sql`)
and 0053 (`0053_msr_retention_audit.sql`) are present; the only absent
sequence is **0054**. The supplied canonical Isabella MLOps migration is
explicitly named 0055 and its follow-up is 0056, so 0054 was reserved by
that upstream numbering and its source file is not present in this
checkout. An earlier revision of this document described a reserved
0051–0054 range ending at 0050; that is superseded by the evidence above.

This gap is recorded as a **medium, documented exception**
(`scripts/audit-repository-gaps.mjs` reports it as
`documented-migration-sequence-gap`), not silently treated as applied
and not replaced with a fabricated no-op migration. No history is
renumbered: applied ledgers bind each migration by name and SHA-256.

Runner behavior (`scripts/db-migration-contract.mjs`,
`scripts/db-migrate.mjs`), verified 2026-12-24:

- The plan is built from the files present, ordered by name; contiguity
  of sequence numbers is not enforced, so the 0054 gap does not block
  bootstrap or replay. The full chain replays 69/69 on an empty
  PostgreSQL (PGlite WASM locally; `postgres:17-alpine` in CI).
- Fail-closed in the other direction: if a target database records an
  applied migration that is missing from this checkout (for example a
  real `0054_*.sql` applied upstream), the runner refuses to plan and
  demands the immutable file be restored. That is the reconciliation
  trigger, and it cannot be bypassed by this exception.
- Documented legacy sequence collisions (0016, 0017, 0031, 0048) remain
  governed by `DOCUMENTED_LEGACY_COLLISIONS` in the same contract.

Before any production database rollout, reconcile the actual database
migration ledger (`public.tamv_schema_migrations`) against this chain.
If a real 0054 exists in that ledger, recover its original immutable SQL
file into `migrations/` and remove this exception. Until then, do not
infer that any 0054 schema change exists in any environment, and do not
fabricate a bridge/no-op file to fill the number.
