# Red-merge exception register — 2026-12-23/24

Standing rule (Edwin Oswaldo Castillo Trejo): merge only with CI
completely green, never in red. The pull requests below were merged
while checks were failing, queued or cancelled. This register records
the exception with evidence; it does not retroactively make those
merges green, and merged does not mean deployed or in production.

Evidence read 2026-12-24 from the GitHub API (account
AnubisVillasenor1): `merged_at` and head SHA per PR, plus the check
runs recorded for that head. Counts are as returned by the API and
include duplicate check suites for the same job names.

| PR | Head | Merged at (UTC) | Check runs at head | Failing checks (deduplicated) |
| --- | --- | --- | --- | --- |
| #79 fix(config): Isabella/ISRK env contract | `10969d8` | 2026-12-23T17:40:33Z | 13 success, 6 failure, 24 cancelled, 4 skipped, 1 neutral | Undermind validate; License/SBOM test-typecheck-build; Isabella CI; Quarantine Guard; PostgreSQL bootstrap/replay; Typecheck and production build |
| #80 Dependabot actions/checkout 4→7 | `c62b06f` | 2026-12-23T17:39:50Z | 11 success, 3 failure, 19 cancelled, 1 neutral | Typecheck and production build; PostgreSQL bootstrap/replay; Quarantine Guard |
| #81 Dependabot actions/setup-node 4→7 | `327fcb0` | 2026-12-23T17:41:17Z | 9 success, 4 failure, 23 queued, 2 skipped, 1 neutral | PostgreSQL bootstrap/replay; Typecheck and production build; CodeQL analyze; Quarantine Guard |
| #82 Dependabot actions/upload-artifact 4→7 | `b14a81b` | 2026-12-23T17:41:35Z | 11 success, 3 failure, 19 cancelled, 1 neutral | Quarantine Guard; Typecheck and production build; PostgreSQL bootstrap/replay |
| #88 Audit functional gaps / baseline | `589f64d` | 2026-12-24T13:46:43Z | 11 success, 6 failure, 24 queued, 4 skipped, 1 cancelled, 1 neutral | CodeRabbit; Undermind validate; Typecheck and production build; License/SBOM test-typecheck-build; PostgreSQL bootstrap/replay; Quarantine Guard; Isabella CI |
| #89 Nexus community fusion | `108285d` | 2026-12-24T13:47:17Z | 14 success, 4 failure, 23 queued, 1 neutral | Isabella CI; License/SBOM test-typecheck-build; PostgreSQL bootstrap/replay; Typecheck and production build |

Combined commit statuses were also `failure` at merge time (Vercel
deployment failures/rate limits and RWX `ci.yml` failures on #88/#89;
Vercel failures on #79).

## Disposition

- The recurring failures were inherited base defects, not introduced by
  #80–#82 (workflow-only bumps). Root causes identified and fixed in
  the lote-1 base-green branch of 2026-12-24: stale presentation/corpus
  artifacts, a non-async test callback, UTF-8 BOM in migrations
  0063/0064, the Isabella MAX_KEYS scrypt timeout test, floating action
  tags, and a Quarantine Guard review verdict with no satisfaction path.
- The #79 merge gates (ISRK tests under Node 24 / pnpm 12.16.1 and
  migration 0054 reconciliation) were closed after the fact on
  2026-12-24: ISRK audit-chain tests pass 5/5 in that toolchain, and
  0054 is reconciled as a documented exception in
  `docs/audits/migration-sequence-exceptions.md`. Neither gate was
  verified before the merge; this register keeps that fact on record.
- No production deployment is claimed for any of these merges.
- Prevention: enable branch protection on `main` requiring the CI
  checks to pass before merging (see the lote-1 report for the exact
  settings), so a red or queued check blocks the merge button instead
  of relying on discipline alone.
