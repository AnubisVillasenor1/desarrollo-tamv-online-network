# Vercel, Gateway and GitBook integration assessment

**Assessment date:** 15 December 2026  
**Canonical repository:** `AnubisVillasenor1/desarrollo-tamv-online-network`  
**Evidence rule:** connector availability and configuration metadata are not proof of a working integration.

## GitHub Actions / CI

The repository's `.github/workflows/ci.yml` workflow is active. It defines quality/production-build, production dependency audit, Python governance, and TTS ledger jobs. The quality job includes repository governance, secret-boundary checks, dependency checks, readiness/environment/deployment evidence, presentation and localization validation, regression tests, TypeScript validation, and production build.

The GitHub Actions workflow endpoint reports the workflow as `active`, but `GET /actions/runs?per_page=10` returned `total_count: 0`; commit/event-specific run queries also returned no runs. The workflow definition exists, but successful execution is **not evidenced**. A candidate run must be inspected by exact commit SHA, with all job results and relevant failure logs. Vercel checks are separate and cannot substitute for repository CI.

A dedicated job is being added to install the pinned Auth0 agent skill from upstream commit `adac23a644848d902d3d40e38a9ed0e6ac0beb8d` using `skills@1.11.0`, explicitly targeting Codex, explicitly running the skills.sh security audit with `--audit` while disabling telemetry with `--no-telemetry`, then verifying the copy's metadata and critical Next.js/security/Vercel reference files. It does not configure an Auth0 tenant or change the application's runtime identity provider.

## Vercel

The latest GitHub combined status for `main` commit `d362541855b75561ec48944f8a3a25bff631e4e6` reports two Vercel contexts in `failure`: [deployment status](https://vercel.com/tamv-ai/desarrollo-tamv-online-network/7j8H7bsLhZDVhnJ21iwVQdt5DnP6) and [deployments filtered to that SHA](https://vercel.com/tamv-ai/~/deployments?repo=github%2FAnubisVillasenor1%2Fdesarrollo-tamv-online-network&filterBranch=main&sha=d362541855b75561ec48944f8a3a25bff631e4e6&status=error%2Cblocked).

The currently accessible Vercel team is `TAMV Online Network` (`team_QbYxBq0wdGuWTaCKV6U5TL2N`, slug `tamvonlinenetwork`). Its Git deployment context returns `linkedProjects: []`, while the failing GitHub status URLs reference the `tamv-ai` scope. This is a scope discrepancy; the exact build/deployment root cause remains unknown because the tool connection cannot yet read the project that owns those checks. Attempting to generate team consent by the `tamv-ai` slug returned `404 Team not found` for the currently connected Vercel identity. The project owner must confirm the exact team ID/slug and add/authorize the connected account, or identify the correct Vercel project/team; a consent link cannot be generated for an unrecognized team.

A one-time, ten-minute team-consent request was generated during this audit, but temporary authorization URLs must not be stored in repository content, issue comments, or persistent documentation. Generate a fresh request through the Vercel connector at the moment an authorized team member is ready to approve it. After approval, resolve the project under the authorized team, verify its repository and production branch, and retrieve the failed deployment's events/logs. Do not promote, roll back, reassign domains, or change production aliases until the correct project and failure cause are verified.

## Gateway for Agents

The Gateway connector is available, but the account does not currently expose a configured TAMV target. Read-only inspection returned **zero registered servers**, **zero running Cloud Execution environments**, and a Free plan with **0 included browser minutes/data**. The account limits show 0 concurrent jobs in use. No TAMV server, shell target, or deployment target is confirmed as connected.

Cloud Execution can be used only after inspecting the quote and obtaining the required explicit launch confirmation; no environment was started for this change. The browser allowance shown by Gateway is zero included minutes, so browser work would require an enabled/paid allowance or another authorized route. No remote build, test, server mutation, deployment, secret rotation, or browser session is claimed.

Operational boundary:
- Provision/register a dedicated TAMV Gateway server or approve a quoted disposable execution when needed; do not guess a target.
- Use least-privilege credentials and a restricted outbound network allowlist.
- Never put GitHub/Vercel/Auth0 tokens, browser cookies, `.env` values, or private-key material in source, research documents, logs, or BookPI events.
- Keep deployments, alias/DNS changes, server mutation, secret rotation, and rollback behind explicit approval and an auditable change record.
## GitBook

The connected GitBook organization is `TAMV ONLINE`, with private space `TAMV ONLINE` (`W6XIbExrClPBV8IEKJwq`). The draft change request `mdeOqMmltR1TZDDNihom` contains the integration/provenance page and will be maintained as a private review draft. It is not a published website.

The GitBook API reports no Git Sync provider for the space, and the organization returned no published sites. Automatic GitHub-to-GitBook synchronization and publication are therefore **not configured**. A space editor must connect Git Sync in GitBook's UI (or complete a supported Git-provider authorization flow) before automatic synchronization can be tested.

Publication contract:
1. Keep GitHub as the canonical, versioned source.
2. Publish only reviewed, public-safe technical documentation; exclude private correspondence, credentials, sensitive personal data, unreviewed legal claims, and material not approved for publication.
3. Confirm repository, branch, root path, visibility/access policy, and review rules before enabling sync.
4. Verify the imported GitBook revision against the Git SHA, check relative links and page hierarchy, and preserve source/provenance metadata.
5. Do not merge a documentation draft as a substitute for configuring and validating Git Sync.

## Academic Writing Toolkit

The historical 13 December audit returned 14 flags for each manuscript. The follow-up audit rebuilt source notes separately from each version's own 15 bibliography entries and returned 23 flags for the full English manuscript and 23 for the full Spanish manuscript; with bibliography sections excluded, it returned 21 for each body. These are tool outputs, **not confirmed defect counts**. Controlled tests reproduced multi-source matching problems, false “phantom” reports for sources appearing after the first `**Source**:` record, and parsing problems with the multiword organization name “European Union.”

Both manuscripts have been updated to place existing bibliography sources beside the claims they directly support (DAO governance, Indigenous data sovereignty/Web3, DIDs and credentials, RFC 8785, Mexican privacy law, EU AI Act, NIST, UNESCO and FAIR data principles). The FAIR passage expressly describes compliance as a target to assess, not a completed capability. The EU AI Act reference identifies the original act and current consolidated EUR-Lex record.

The new [citation QA follow-up report](../research/reviews/academic-writing-toolkit-citation-audit-2026-12-15.md) records the counts, controlled parser checks, official-source spot checks, and open limitations. The historical [13 December report](../research/reviews/academic-writing-toolkit-citation-audit-2026-12-13.md) is retained. DOI/title/author/venue metadata and claim-level source support still need human verification. Frontiers' current Harvard author-date example contains the author-year comma, so the tool's generic comma warning is a false positive for that form; confirm whether the specific submission uses Harvard or Vancouver before a final style pass.
## Undermind research imports

Seven selected research artifacts are versioned under `docs/research/undermind/`, with source/workspace provenance in their headers. This is a curated import, not a complete workspace export. Material screened for credential-shaped examples, private-key fields, personal data, or unclear rights remains excluded until redaction, licensing, privacy, and provenance review is recorded. An imported manuscript or architecture decision record does not prove implementation or production behavior.

## Current release decision

**Not verified as production-ready.** Vercel checks are failing and the relevant deployment logs are not accessible in the current scope; the GitHub Actions API returns no workflow runs; GitBook Git Sync is absent; and citation flags remain open for item-level adjudication. Reassess after exact-commit CI, Vercel build/runtime checks, GitBook sync/access verification, and academic citation review are complete.
