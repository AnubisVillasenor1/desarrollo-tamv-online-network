# Auth0 Agent Skills — TAMV integration record

**Status date:** 15 December 2026  
**Install command:** `pnpm skills:auth0:install`  
**Verification command:** `pnpm skills:auth0:verify`  
**Upstream repository:** https://github.com/auth0/agent-skills  
**Pinned upstream commit:** `adac23a644848d902d3d40e38a9ed0e6ac0beb8d`  
**Pinned CLI package:** `skills@1.11.0`  
**Upstream skill:** `plugins/auth0/skills/auth0/SKILL.md`  
**Upstream license:** Apache-2.0  
**Upstream skill version:** 2.10.0  
**Current runtime authentication provider:** Better Auth (`better-auth` in `package.json`).

## Installation model

The repository provides a reproducible installer pinned to an immutable upstream commit and a pinned Skills CLI version. It explicitly targets the Codex agent and copies the `auth0` skill into `.agents/skills/auth0/`. After installation, the wrapper independently fetches the exact upstream commit with Git, compares SHA-256 hashes for the required source files, and writes `.tamv-provenance.json` only when every compared file matches. The `--no-telemetry` CLI option disables telemetry while keeping the skills security audit enabled; do not replace it with `DISABLE_TELEMETRY=1`, which the CLI documents as an audit-bypass path. That generated directory is ignored by Git to avoid committing hundreds of upstream reference files. Re-run the install command in a fresh development environment to restore it.

The CI workflow has an independent job that performs the pinned installation, verifies the local provenance manifest against the expected commit/version/license/CLI, and re-computes hashes for every required file to detect post-install changes. This job is the verification contract; the integration is not considered verified until a GitHub Actions run for the candidate commit completes successfully. The current repository has had no GitHub Actions runs returned by the Actions API as of this status date, so no successful run is claimed here.

## Security and runtime boundary

Installing agent guidance **does not migrate authentication**. Do not add Auth0 SDKs, tenant settings, callback URLs, secrets, middleware, or runtime provider switching as a side effect of this task. Better Auth remains the active provider unless a separately reviewed architecture decision authorizes a migration.

Treat third-party skill instructions and examples as input requiring review. The pinned upstream revision and license are documented so changes are traceable. The verification job checks the provenance manifest, the expected source pin, the exact file inventory, and content hashes; it does not execute skill instructions, configure an Auth0 tenant, prove tenant security, or prove a production identity flow.

## Commands

Install or refresh the pinned skill in the local project:

```sh
pnpm skills:auth0:install
pnpm skills:auth0:verify
```

The install command searches the complete upstream tree (`--full-depth`) because the skill lives at `plugins/auth0/skills/auth0/SKILL.md`; it uses the pinned source and CLI version, copy mode, disabled telemetry, and no generated lockfile. The pinned commit in `package.json` is the version boundary. Update the pin only through a reviewed change that inspects the upstream diff and license, then validates the resulting skill files.

## Vercel and deployment

The Vercel authorization request is team-scoped and requires explicit approval by a team member. The currently visible `tamvonlinenetwork` team reports no linked Git projects through the connected Vercel context, while the failing GitHub status URLs reference a `tamv-ai` scope. That discrepancy is unresolved; it is not evidence that the project is correctly linked or deployed.

The separate Auth0 skill installation job does not authorize Vercel, create a project, change aliases, configure Auth0, or deploy the application. Production deployment and alias changes remain behind explicit approval and evidence review.

## Acceptance evidence

- [x] Source repository, immutable upstream commit, source path, Apache-2.0 license, skill version, and CLI version recorded.
- [x] Installation and verification commands defined in `package.json`.
- [x] Installer independently compares required copied-file SHA-256 hashes against the pinned upstream Git commit before recording provenance.
- [x] Automated regression tests cover a valid manifest, post-install tampering, and an incorrect source commit.
- [x] CI install/verification job added.
- [x] Better Auth retained; no Auth0 runtime dependency or tenant secret introduced by this integration.
- [ ] Candidate CI job passes for the exact commit SHA.
- [ ] Human review of the upstream skill and its use in a real Auth0-related code change.
- [ ] If a runtime migration is later desired, architecture decision, threat model, route/session/database audit, migration plan, tests, and rollback plan are required.
