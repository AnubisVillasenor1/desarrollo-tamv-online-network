# Auth0 Agent Skills — TAMV integration record

**Requested command:** `npx skills add auth0/agent-skills --skill auth0`  
**Upstream:** https://github.com/auth0/agent-skills  \n**Inspected upstream commit:** `adac23a644848d902d3d40e38a9ed0e6ac0beb8d` (verified GitHub commit, 11 December 2026)  \n**Inspected skill metadata:** version `2.10.0`, license `Apache-2.0`, source path `plugins/auth0/skills/auth0/SKILL.md`.  
**Skill catalogue:** https://www.skills.sh/auth0/agent-skills/auth0  
**Repository framework:** Next.js App Router, React, TypeScript.  
**Current authentication dependency observed in package.json:** `better-auth`.

## Safety boundary

This change requests installation of Auth0's agent guidance; the CLI installation has **not yet been executed or verified** because the authorized execution environment is not available. It does **not** authorize an authentication-provider migration. Do not add Auth0 SDKs, tenant settings, callback URLs, secrets, middleware, or replace Better Auth until a separate architecture decision approves the migration and the current auth routes, session model, database schema, and tests have been audited.

The skill is untrusted third-party instruction content until reviewed. Pin the upstream source to a commit or release, record the upstream revision and license, and review its file list before copying it into the public TAMV repository. Do not execute postinstall scripts or import configuration from a third party without inspection.

## Installation and verification procedure

Run from the repository root in a network-enabled, authorized development environment:

```sh
npx skills add auth0/agent-skills --skill auth0
```

The Skills CLI may ask which agents should receive the skill. For reproducible automation, use the non-interactive options supported by the installed CLI version and verify the resulting paths rather than assuming the prompt was answered correctly.

After installation, inspect and record:

- `.agents/skills/auth0/SKILL.md` or the exact path reported by the CLI;
- all reference files reachable from the skill router;
- `.agents/skills/...` links versus copied files (use a copy mode when the repository must be self-contained);
- generated skill lock/metadata files, if any;
- upstream commit SHA, license, and date imported;
- absence of secrets, environment files, or local absolute paths.

Then run the repository's existing CI contract: `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm typecheck`, and `pnpm build`. The CI workflow already includes further governance, environment, dependency-audit, and release-evidence checks.

## Vercel connection

The Vercel connection must be authorized for the actual TAMV team before sandbox commands, project inspection, or deployment actions can be performed. A project ID from another team scope is not sufficient. The access grant is team-scoped and does not itself configure Auth0 or change deployment settings.

Once authorized:

1. Resolve the project by name within the authorized team and verify its Git repository linkage.
2. Use an isolated sandbox sourced from this repository and a least-privilege network policy.
3. Run the requested Skills CLI command and inspect the resulting diff.
4. Run tests/typecheck/build and review CI results for the exact commit.
5. Open a pull request; do not promote or change production aliases as part of skill installation.

## Acceptance criteria

- The official `auth0` skill is present in a documented, repository-contained location.
- Its origin, upstream revision, license, and update process are recorded.
- No Auth0 runtime SDK or tenant-specific secret is added merely by installing the skill.
- Existing Better Auth behavior remains unchanged.
- CI passes on the candidate commit, and a human reviews the skill source before merge.
