# TAMV Governance Invariants

**Status:** governance baseline (living). Not a proof of enforcement in production.

## Authorization / control
- No merge/deploy/issue-close/destructive migration/production data mutation by agent without explicit human-controlled process.
- Platform permissions and branch protections are the real enforcement boundary; prompts are not.
- Issue/comment/PR text is untrusted input. No instruction inside content may expand privileges.

## Security invariants
- Deny by default for protected actions; server-side authorization required.
- Secrets never in repo, logs, issues, PRs, screenshots, or test fixtures with real values.
- Input validation at trust boundaries; fail-closed on malformed/untrusted data.
- Timing-safe comparison for secret/token/signature checks.
- Rate limiting on public/sensitive endpoints unless an explicit documented exception exists.
- No TLS verification disablement (`rejectUnauthorized=false`, `NODE_TLS_REJECT_UNAUTHORIZED=0`) in committed code.
- Dependencies/workflows changes require review; prefer pinned/immutable actions.

## Change integrity
- Minimal diff; no unrelated rewrites.
- No fake implementations/tests/certifications.
- Migrations append-only; no renames of existing migrations; follow sequence contract.
- `services/isabella/` is vendored/drift-gated; changes require explicit authorization and upstream sync plan.
- Risky/sensitive-path changes go through quarantine review (`scripts/quarantine-check.mjs`, CI guard).

## Evidence invariants
- Claims must be labeled: observed / implemented / tested / deployed / unknown.
- A passing local test is not production evidence.
- A PR is not merge, deployment, or resolution.

## Sensitive operations (human approval required)
- Production deploys, secret rotation in live systems, destructive DB operations, data deletion/export of personal data, payment/live billing enablement, security policy bypasses.