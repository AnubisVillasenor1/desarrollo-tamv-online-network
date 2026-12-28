# Production closure runner

The production-closure runner consolidates the repository's existing release checks into one deterministic, ordered entry point. It does not replace CI, does not deploy, and does not apply database migrations.

## Commands

```bash
# Print the ordered plan. No checks are executed.
pnpm production:closure

# Verify that every registered command exists in package.json and CI.
pnpm production:closure -- --check-ci

# Execute all gates sequentially and report every result.
pnpm production:closure -- --execute
```

The execution mode continues after a failed command so the run collects a complete diagnostic set. A non-zero exit code means at least one gate failed. Review each command's output before changing code or promoting a deployment.

## Gate order

1. Environment template consistency (`env:check`).
2. Secret-boundary static audit (`security:secrets`).
3. Repository links, assets, and API classification (`audit:gaps --strict`).
4. Functional inventory integrity (`audit:functional`).
5. Account-erasure dependency blockers (`audit:account-erasure`).
6. Research catalogue consistency (`research:catalog:check`).
7. Release-gate evidence (`release:gates`).
8. Production-readiness scorecard freshness (`readiness:scorecard:check`).
9. TypeScript typecheck.
10. Automated test suite.
11. Production build.

## Interpretation limits

A successful local run proves only that the listed commands passed in that execution environment. It does not prove that GitHub Actions is green on the candidate commit, external API credentials are valid, migrations were applied to production, mail was delivered, key custody is production-grade, or the live Vercel deployment serves the expected commit. Those remain separate, evidence-bearing release gates.

The registry is intentionally fail-closed: if a registered package script or its corresponding CI command disappears, `--check-ci` exits non-zero. When adding or renaming a gate, update the registry, the package script, the CI workflow, and its tests in the same change.
