# Project wiring hardening — follow-up audit

**Date:** 2026-12-15  
**Repository:** `AnubisVillasenor1/desarrollo-tamv-online-network`  
**Reviewed branch:** `v0/project-wiring-hardening`  
**Follow-up branch:** `fix/project-wiring-hardening-followup`  
**Baseline reviewed:** `main` at `97fea10586859c93b381ae777880883037c7c632`

## Branch disposition

The original `v0/project-wiring-hardening` branch was merged by PR #1 on 2026-12-13. Its merge commit was `b83fb4a6717e304f7999c17118682a2e43d6513e`. The follow-up is based on the current `main`, not on the stale branch, to avoid reapplying already merged changes.

## Findings and corrections

### P0 — Bootstrap applied two overlapping schema sources

The previous `scripts/db-bootstrap.mjs` executed `database/base-schema.sql` and then every file in `migrations/`, including `0000_familiar_speedball.sql`. A direct inventory of the two SQL files found **21 table names in common**. Since the overlapping DDL uses ordinary `CREATE TABLE` statements, this path could fail on duplicate relations and was not a valid canonical bootstrap path.

**Correction:** `db-bootstrap.mjs` now delegates to `db-migrate.mjs` instead of independently executing SQL. It obtains the read-only plan digest and passes that exact digest to the apply process. The runner recomputes the plan and, while holding its PostgreSQL advisory lock, permits `--bootstrap-only` only when the tracker is absent, the public schema has no application tables, and the immutable `0000_familiar_speedball.sql` baseline is present. Existing/untracked schemas fail closed. Each migration retains its transaction and SHA-256 ledger checks.

`database/base-schema.sql` is explicitly documented as a reference snapshot and must not be executed alongside the migration chain.

### P1 — Push CI omitted important branch families

The prior workflow only ran on pushes to `main`, `feat/**`, `fix/**` and `security/**`. It did not trigger push CI for `v0/**`, `evolution/**`, `audit/**` or other branch namespaces.

**Correction:** push CI now runs for all branches. Pull-request target filters remain explicit; `workflow_dispatch` remains available.

### P1 — Database migration behavior lacked an automated disposable-PostgreSQL gate

Unit tests validate migration planning, hashes, baseline classification and historical collision exceptions, but do not prove the full SQL chain can bootstrap a real PostgreSQL instance.

**Correction:** CI now includes a PostgreSQL 17 service job that installs the frozen dependency graph, runs `pnpm db:bootstrap`, and then asserts that a second read-only `pnpm db:migrate` plan reports zero pending migrations. The existing bootstrap postflight also runs the repository's strict schema preflight.

### P1 — Operation-ledger reads did not validate the full event sequence

The prior reader checked the latest event/version and digest shapes, but did not require a contiguous version sequence, verify predecessor-hash linkage, validate every state transition, or ensure each event used the operation's request digest.

**Correction:** `lib/governance/operation-read.ts` now validates contiguous event versions, allowed state transitions, predecessor hashes, request-digest consistency and final result-digest consistency. Regression tests cover valid chains, broken links, missing versions, digest mismatch and invalid transitions.

**Remaining limitation:** the reader does not recompute each event hash from all persisted fields; the current v1 event-hash payload does not bind every database field (notably `actor_ref`). This remains a ledger-integrity improvement, not an independent cryptographic witness. The ledger still has no production write adapter in this scope; the existing API is read-only.

## Verification boundary

At audit time, the GitHub Actions API returned zero workflow runs for the repository, despite the CI workflow being active. This is not evidence that the tests passed or failed. The current environment did not provide a connected disposable PostgreSQL server or a working local checkout with dependencies, so the revised bootstrap was not executed here.

The following must be observed on the exact follow-up commit before release:

- PostgreSQL migration integration job succeeds from an empty database.
- A second migration plan reports zero pending migrations.
- Full unit suite, TypeScript check, secret boundary, dependency audit and production build pass.
- No migration is applied to a shared/production database during this audit.
- Database identity, schema ledger and backup/restore readiness are reviewed before any real environment migration.

## Release decision

The identified duplicate-schema bootstrap path is corrected in code, and a reproducible PostgreSQL CI gate is added. **This document does not certify that the fix has executed successfully yet.** Production remains blocked until the CI evidence above is available and reviewed.
