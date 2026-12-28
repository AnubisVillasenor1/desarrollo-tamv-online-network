# TAMV CI runner policy

**Status:** operational fallback policy, 2026-12-27.

## Required validation

Required pull-request gates use GitHub-hosted `ubuntu-24.04` runners. This includes repository CI, Isabella CI, CodeQL, secret scanning, quarantine validation, license/SBOM evidence, research-review validation, and the Undermind integration contract.

The reason is operational: required checks were remaining queued on `depot-ubuntu-24.04` while Vercel preview builds were completing. A required check must not depend on a custom runner pool whose availability is not demonstrated by a current health check.

## Depot and self-hosted runners

- Optional workflows may continue using `depot-ubuntu-24.04` where they are specifically testing Depot or a specialized execution profile.
- `.github/workflows/actions-doctor.yml` runs on GitHub-hosted infrastructure so it can inspect workflow metadata even when the Depot runner pool is unavailable.
- `.github/workflows/tamv-native-runner.yml` remains manual-only, restricted to trusted `main`, and uses `[self-hosted, tamv-runner]`. Never execute untrusted pull-request code on that host.
- `.github/workflows/tamv-governance-gate-test.yml` covers Ubuntu, Windows and macOS without making its required path depend on Depot.

## Re-enabling Depot for required gates

Do not move required checks back to Depot solely because a runner label exists. First demonstrate a successful health check and a bounded queue time on a test branch. Keep a GitHub-hosted fallback for the required correctness/security gates unless the team has an explicit, monitored runner-availability SLO.

## Scope and limits

Changing the runner label does not make a failing test pass. It only restores execution so the tests can provide evidence. A green Vercel preview is not a substitute for GitHub Actions, CodeQL, secret scanning, migration replay, or integration tests.
