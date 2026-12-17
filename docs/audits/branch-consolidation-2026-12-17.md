# TAMV branch consolidation audit — 2026-12-17

## Scope and method

Repository: `AnubisVillasenor1/desarrollo-tamv-online-network`  
Default branch at audit time: `main`  
Observed main SHA: `e563cb1838cd7dba404f42e321fa5ea75904be4c`  
Branch protection: all seven branches returned `protected: false` in the branch listing. This is a governance risk: protect `main`, require CI and review, and prevent force-push/deletion of the release branch.

The table is based on GitHub's compare endpoint against `main`, not on branch names or age alone. Ahead/behind counts can change as `main` advances. No branch deletion was executed by this audit.

## Branch inventory and decision

| Branch | Ahead | Behind | Files changed in compare | Decision |
|---|---:|---:|---:|---|
| `main` | — | — | — | **KEEP** — canonical integration branch; enable protection. |
| `feat/undermind-full-knowledge-migration-2026-12-17` | 170 | 2 | 149 | **KEEP / IMPLEMENT** — PR #28 open, draft. Large import; review CI and source completeness, then merge only after gates. |
| `feat/isabella-omega-foundation-2026-12-16` | 0 | 16 | 0 | **DELETE CANDIDATE** — no unique commits versus main in current comparison. Confirm no open PR, deployment alias or external automation depends on the name before deletion. |
| `feat/research-implementation-2026-12-15` | 0 | 117 | 0 | **DELETE CANDIDATE** — no unique commits versus main in current comparison. Confirm no external dependency before deletion. |
| `feat/research-integration-2026-12-15` | 0 | 43 | 0 | **DELETE CANDIDATE** — no unique commits versus main in current comparison. Confirm no external dependency before deletion. |
| `v0/anubisvillasenor-b041e74b` | 0 | 188 | 0 | **DELETE CANDIDATE** — fully behind main in current comparison. Check tags/releases/aliases first. |
| `v0/revision-gobernanza-ux` | 13 | 246 | 57 | **KEEP / TRIAGE** — divergent branch with unique commits and marketplace/auth/profile/UI changes. Do not delete. Cherry-pick or port reviewed commits into a fresh branch from main, test, then archive/delete only after reconciliation. |

The ahead/behind figures above were returned by GitHub on 2026-12-17. They are snapshots, not permanent facts.

## Pull requests and preservation

- PR #28 — [Undermind research corpus migration in the fork](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/28): open, draft, 149 changed files; GitHub currently reports `mergeable=false`. Keep the branch while resolving the base divergence.
- PR #183 — [same Undermind branch targeting upstream](https://github.com/OsoPanda1/desarrollo-tamv-online-network/pull/183): open and not draft; GitHub reports `mergeable=true` against upstream `main`. This is the same head branch targeting a different repository, not a second independent implementation. Decide which repository is canonical before merging either PR; do not merge both blindly.
- PR #27 — isolated PQC bridge: merged.
- PR #26 — MSR outbox delivery/recovery: merged.
- Another open PR covers account linking and Isabella chat fallback; inspect its diff and checks before merging. Do not treat its existence as proof of production readiness.

## Safe branch deletion procedure

The current GitHub connection exposes branch listing and compare operations but no branch-delete action. Therefore this audit does **not** claim to have deleted any branch. A maintainer should delete only the four deletion candidates after checking:

1. No open PR, release tag, deployment alias, environment setting, cron, or external automation references the branch.
2. `git merge-base --is-ancestor <branch> main` succeeds and `git rev-list --left-right --count main...<branch>` reports zero commits unique to the branch.
3. Any needed branch-only commits have been archived as patches or tags.
4. Delete the remote ref through GitHub's branch UI/API, not by changing a local branch alone.

Example read-only checks:

```bash
git fetch origin --prune
git merge-base --is-ancestor origin/feat/research-integration-2026-12-15 origin/main
git rev-list --left-right --count origin/main...origin/feat/research-integration-2026-12-15
```

## Consolidation policy

- One short-lived feature branch per independently reviewable workstream.
- Rebase/update from current `main` before final CI, then test the exact candidate SHA.
- Never merge solely because a branch is old, nor delete a divergent branch by name.
- Keep Undermind ingestion, Red Hat integration and Isabella ML runtime changes separately reviewable if they have different external prerequisites.
- Treat research documents as evidence inputs, not as automatic permission to train on data or redistribute full text.
- Require PR, tests, CI, migration plan, secret scan and deployment verification for production promotion.


## Latest state after the Red Hat / Isabella corpus tranche

- Targeted workflow [50114026629](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions/runs/50114026629) passed importer tests, corpus generation/tests, Red Hat OAuth tests, progress/readiness reports, environment-variable audit and SHA-256 manifest generation. `pnpm env:check` equivalent reported 126 documented variables and zero undocumented variables after the six MUO/TIME-UP names were added to `.env.example`.
- The generated corpus was refreshed by the workflow; the latest branch head after the README update was `a3701834275579f4a377fdb9a159ac2b3f398590`. CI/CodeQL still need final confirmation on the latest head.
- Current readiness snapshot: 65/100 verified, 15/100 declared, 20/100 unknown; 3/4 release gates passed and one blocked. The readiness report still says `ready: false`.


## Branch disposition refreshed — 2026-12-17T17:33Z

The destination repository currently exposes seven branches:

| Branch | Comparison with `main` | Recommendation | Reason |
|---|---|---|---|
| `main` | canonical base | KEEP | Current target base; branch protection is not enabled according to the API snapshot. |
| `feat/undermind-full-knowledge-migration-2026-12-17` | 173 commits ahead, 2 behind; 151 files in PR #28 | KEEP / CORRECT | Only branch carrying the current migration + Isabella corpus + Red Hat adapter tranche. PR #28 is still Draft and GitHub reports `mergeable=false`. |
| `feat/isabella-omega-foundation-2026-12-16` | 0 ahead, 16 behind | DELETE CANDIDATE | No unique commits relative to main; retain only if an external deployment still references it. |
| `feat/research-implementation-2026-12-15` | 0 ahead, 117 behind | DELETE CANDIDATE | No unique commits relative to main. |
| `feat/research-integration-2026-12-15` | 0 ahead, 43 behind | DELETE CANDIDATE | No unique commits relative to main. |
| `v0/anubisvillasenor-b041e74b` | 0 ahead, 188 behind | DELETE CANDIDATE | No unique commits relative to main. |
| `v0/revision-gobernanza-ux` | 13 ahead, 246 behind; 57 changed files | REVIEW / PORT SELECTIVELY | Contains unique commits and divergent UI/API work; do not delete until its 13 unique commits and 57 file changes are triaged. |

No branch was deleted. The connected GitHub toolset does not expose a branch-delete operation. The four delete candidates are safe only from a commit-reachability perspective, not from deployment, external automation, or human-workflow perspective.

### Duplicate pull request consolidation

- Closed [OsoPanda1/desarrollo-tamv-online-network PR #183](https://github.com/OsoPanda1/desarrollo-tamv-online-network/pull/183) as a duplicate of the explicitly selected destination PR #28. The source branch and commits remain intact.
- Keep [AnubisVillasenor1/desarrollo-tamv-online-network PR #28](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/pull/28) open as Draft. It must not be merged while it is divergent/unmergeable and the full CI/CodeQL checks have not passed on the final SHA.

### CI failure triage

At SHA `e6ea56047b5575e4fc04e161dc7211ae1ee8a24b`, CI failed in `Validate generated presentation` because `docs/presentation/tamv-executive-brief.{html,md}` were stale. Both generated files were rebuilt from the source scorecard, historical deployment observation, package metadata and current test-file count. New candidate SHA: `f1ab26bd10210b1dc0cdfdc41ddb52537f245767`.

At that SHA:
- Secret scanning: passed.
- Targeted Undermind/Red Hat validation: passed on earlier SHA `e6ea560...`; this specific targeted workflow has not yet been observed on `f1ab26b...`.
- Full CI: in progress.
- CodeQL: in progress.
- Vercel deployment/build: not confirmed; previous checks hit account build-rate limits.
- Readiness score remains 65/100 verified, 15/100 declared, 20/100 unknown; release gates 3/4, global `ready=false`. No readiness uplift was awarded for code that has not passed the final checks.

### Remaining branch consolidation work

1. Resolve the two-commit divergence between current `main` and the migration branch without dropping either the MSR outbox hardening or migration commits.
2. Wait for CI/CodeQL on the current candidate SHA; address any new failures rather than bypassing gates.
3. Review the 13 unique commits in `v0/revision-gobernanza-ux` before porting or retiring that branch.
4. Confirm no deployment, Vercel alias, workflow, or external automation depends on any branch marked delete candidate before manual deletion.


## Reconciliation of main completed — 2026-12-17

A two-parent merge commit was created without force-pushing or dropping either side:
- Migration branch parent: `149c4e0de6268855d3df7698d32ff4c3e01973d0`
- `main` parent: `e563cb1838cd7dba404f42e321fa5ea75904be4c`
- Merge commit: `f80bbe7e7974253844c936ab07f750c3032223e3`
- Main's 17 changed paths were reconciled into the branch. `.env.example` and `package.json` were merged to preserve both the M.U.O./Red Hat/Undermind configuration and MSR outbox configuration.
- GitHub compare now reports branch `ahead 178 / behind 0`; PR #28 is reported mergeable by the latest query. It remains Draft pending final checks.
- The merge commit itself has no GitHub Actions run registered yet. The prior full CI run on `149c4e0` was still in progress; therefore no CI/CodeQL result is claimed for `f80bbe7`.


## Final corpus refresh and latest workflow evidence — 2026-12-17

- After the README and migration fixes, the generated Isabella corpus was refreshed by the repository's `refresh-generated-corpus` job. It reported `Corpus escrito: data/isabella/corpus.json (1827 documentos)` and pushed commit `6ee031245744d5065e138039694fd55f2fe4319b`.
- The paired Undermind/Red Hat validation workflow `50116292794` completed successfully on source SHA `97c2b34bb1f5944117021ec2c1c2a7655990b323`; both `refresh-generated-corpus` and `validate` jobs passed. The validation covers the importer, generated corpus assertions, Red Hat OAuth contract tests, progress/readiness output, environment-name audit and SHA-256 manifest generation.
- Because the corpus bot commit was made with the GitHub Actions token, the platform's new PR checks on the resulting SHA `6ee0312...` are marked `action_required`; they are not passing checks. A fresh direct repository update is required to trigger checks on the exact final tree. The global CI/CodeQL/release gates remain unapproved until then.
- The PostgreSQL bootstrap on SHA `d2f7b96f...` found the 0037 sequence collision; it stopped before applying any migration. The outbox migration has since been moved to `0046_msr_outbox_delivery_leases.sql`. A green PostgreSQL bootstrap on the latest SHA is still required to prove that correction.
- The generated executive presentation was refreshed to 232 test files after adding the MSR outbox test. Full CI had previously failed because the count was stale; this correction is included in the current tree but still needs a green run.


## CI debt-reduction tranche — 2026-12-17

A subsequent full-suite run exposed six unrelated/pre-existing contract defects; fixes have been committed on this branch:

1. `tests/account-settings-recovery-contract.test.mjs`: replaced a malformed Unicode regular expression containing escaped backticks with an exact string assertion.
2. `README.md`: regenerated the functional-status section from `data/production/functional-status.json` (38 functions, 25 coded/declared, eight locally checked); this preserves the source-of-truth contract.
3. `components/tamv-section-media.tsx`: registered the existing `public/visuals/hcu-hypergraph-field.svg` asset as HCU media with bilingual alt text and provenance.
4. `lib/integrations/registry.ts`: clarified that a Figshare token does not prove private-account access and that no webhook is declared.
5. `lib/isabella/answer.ts`: live-price / live-exchange-rate queries (for example “precio del bitcoin hoy”) now return an explicit no-evidence response unless a real-time feed is integrated. Mention of an asset in a research corpus is not a live quote.
6. `tests/public-api-openapi.test.mjs`: classified the three admin-only Figshare GET endpoints as private rather than leaving them unclassified.

The targeted Undermind/Red Hat workflow on source SHA `24a03a2604bc5c76fc193ecfc6abdc0c49ba3267` completed with both validation and corpus-refresh jobs successful. The refresh job updated `data/isabella/corpus.json` on SHA `7d15b74e82303e7d5d2a0361950e585e13750a7c`. The current full CI must run again on the post-refresh candidate; the preceding full-suite run had failed on the six defects listed above, the duplicate migration prefix, and the stale presentation count. No full-suite pass is claimed until a fresh run completes.
