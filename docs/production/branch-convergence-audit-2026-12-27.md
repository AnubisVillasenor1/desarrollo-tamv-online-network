# Branch convergence audit — 2026-12-27

## Scope and rules

Repository: `AnubisVillasenor1/desarrollo-tamv-online-network`

Baseline observed during this audit:
- Default branch: `main`
- Baseline commit: `a161fc810af9e2c86f4ec6bd75501533f5219efa`
- Audit method: GitHub compare API, open pull request metadata, and commit check runs.
- This is a point-in-time report, not a live dashboard.

**Do not merge branches solely because they contain more commits.** The branches below are divergent from `main`; their commit ancestry, generated assets, migration history, API contracts, and CI evidence must be reconciled first. `mergeable=false` or an unknown mergeability result is not permission to force-push or overwrite files.

## Branch inventory

| Branch | Ahead / behind main | Changed files in compare | Current disposition |
|---|---:|---:|---|
| `fix/base-verde-ci-2026-12-24` | 3 / 14 | 3 | PR #94; small CI/base fix candidate. Validate on current main before merging. |
| `feat/fase2-api-isabella-2026-12-24` | 1 / 28 | 25 | PR #93; review auth, rate limits, response contracts, and fail-closed behavior. |
| `feat/fase2-opencode-2026-12-24` | 2 / 28 | 41 | PR #95 targets the API branch, not main; keep dependency ordering explicit. |
| `feat/fase2-visual-marketplace-2026-12-24` | 3 / 28 | 63 | PR #96 targets the OpenCode branch; merge only after its base is reconciled. |
| `feat/agent-browser-omega-governed-runtime-2026-12-27` | 6 / 14 | 49 | PR #104; inspect CI and CROWN/runtime permission boundaries. |
| `feat/pqc-bridge-operational-2026-12-27` | 21 / 14 | 56 | PR #105; keep PQC implementation LAB/RESEARCH ONLY until key custody, interoperability, anti-replay, and independent review gates pass. |
| `feat/toip-03-origin-integrity-protocol` | 52 / 30 | 14 | No open PR observed; security-sensitive protocol and migration changes require a dedicated review against current TOIP contracts. |
| `v0/capacidades-pqc-tsa-doi-push-baja` | 17 / 22 | 143 | No open PR observed; large diverged branch, do not merge wholesale. Extract and review changes by bounded feature. |
| `v0/deuda-tecnica-total-2026-12-27` | 18 / 22 | 173 | No open PR observed; includes broad API/community/account changes. Rebase or port small changes in isolated PRs after duplicate/conflict analysis. |
| `fix/lote1-base-verde-2026-12-24` | 0 / 22 | 0 | No unique commits relative to main at audit time; retain until refs and external dependencies are checked, then prune only under explicit authorization. |
| `octopus-review` | 0 / 23 | 0 | No unique commits relative to main at audit time; retain until refs and external dependencies are checked, then prune only under explicit authorization. |

PR #107 adds the production-closure gate registry. It is a separate, bounded operational change and must pass CI before merge.

## Recommended integration order

1. **Stabilize the base.** Resolve PR #94 against the current `main`; verify migration checks, CI scripts, and generated corpus behavior. Do not treat the branch name “base verde” as evidence of green CI.
2. **Land API contracts.** Review PR #93 against the current base, especially auth, rate limits, schema validation, error shapes, and explicit denial defaults.
3. **Preserve dependent PR bases.** Rebase/re-target PR #95 after the API contract is integrated; then rebase/re-target PR #96 after OpenCode is integrated. Do not merge these stacked PRs out of order.
4. **Review independent infrastructure separately.** PR #104 (agent runtime) and PR #105 (PQC bridge) require independent CI and security review; neither should be coupled to a large branch cleanup.
5. **Treat TOIP 0.3 as a protocol release.** Verify canonical vectors, signatures, migration replay, key rotation/revocation, BookPI persistence, and tamper rejection before claiming closure.
6. **Extract from broad V0 branches.** Compare the capabilities/debt branches against all open PRs, identify unique files/commits, and port only coherent feature slices to fresh branches based on the updated `main`.
7. **Prune stale refs last.** Delete no branch until uniqueness, open PR references, release tags, and rollback needs have been checked.

## Required release evidence

For each merge candidate, retain:
- exact head and base SHAs;
- changed-file list and migration inventory;
- CI results on the candidate commit;
- tests for denial paths, malformed inputs, replay, and authorization;
- explicit list of external services not exercised;
- post-merge deployment SHA and smoke-test evidence, if deployment is authorized.

Status vocabulary remains: **specified ≠ implemented ≠ tested ≠ deployed**. No branch in this report is marked production-ready by ancestry or commit count alone.
