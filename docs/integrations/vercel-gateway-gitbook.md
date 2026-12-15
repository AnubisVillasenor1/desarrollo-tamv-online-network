# Vercel, Gateway and GitBook integration assessment

**Assessment date:** 15 December 2026  
**Canonical repository:** `AnubisVillasenor1/desarrollo-tamv-online-network`  
**Evidence rule:** connector availability and configuration metadata are not proof of a working integration.

## GitHub Actions / CI

The repository's `.github/workflows/ci.yml` workflow is active. It defines quality/production-build, production dependency audit, Python governance, and TTS ledger jobs. The quality job includes repository governance, secret-boundary checks, dependency checks, readiness/environment/deployment evidence, presentation and localization validation, regression tests, TypeScript validation, and production build.

The GitHub Actions workflow endpoint reports the workflow as `active`, but `GET /actions/runs?per_page=10` returned `total_count: 0`; commit/event-specific run queries also returned no runs. The workflow definition exists, but successful execution is **not evidenced**. A candidate run must be inspected by exact commit SHA, with all job results and relevant failure logs. Vercel checks are separate and cannot substitute for repository CI.

A dedicated job is being added to install the pinned Auth0 agent skill from upstream commit `adac23a644848d902d3d40e38a9ed0e6ac0beb8d` using `skills@1.11.0`, then verify the copy's metadata and critical Next.js/security/Vercel reference files. It does not configure an Auth0 tenant or change the application's runtime identity provider.

## Vercel

The latest GitHub combined status for `main` commit `d362541855b75561ec48944f8a3a25bff631e4e6` reports two Vercel contexts in `failure`: [deployment status](https://vercel.com/tamv-ai/desarrollo-tamv-online-network/7j8H7bsLhZDVhnJ21iwVQdt5DnP6) and [deployments filtered to that SHA](https://vercel.com/tamv-ai/~/deployments?repo=github%2FAnubisVillasenor1%2Fdesarrollo-tamv-online-network&filterBranch=main&sha=d362541855b75561ec48944f8a3a25bff631e4e6&status=error%2Cblocked).

The currently accessible Vercel team is `TAMV Online Network` (`team_QbYxBq0wdGuWTaCKV6U5TL2N`, slug `tamvonlinenetwork`). Its Git deployment context returns `linkedProjects: []`, while the failing GitHub status URLs reference the `tamv-ai` scope. This is a scope discrepancy; the exact build/deployment root cause remains unknown because the tool connection cannot yet read the project that owns those checks.

A one-time, ten-minute team-consent request was generated during this audit, but temporary authorization URLs must not be stored in repository content, issue comments, or persistent documentation. Generate a fresh request through the Vercel connector at the moment an authorized team member is ready to approve it. After approval, resolve the project under the authorized team, verify its repository and production branch, and retrieve the failed deployment's events/logs. Do not promote, roll back, reassign domains, or change production aliases until the correct project and failure cause are verified.

## Gateway for Agents

Gateway provides privileged capabilities such as disposable cloud execution, hosted browsers, SSH/server administration, file transfer, secrets, and operational workflows. Connector availability does not prove that a TAMV server, shell target, token, or deployment target is configured.

The cloud-execution tool requires a cost quote and explicit confirmation before launch; no disposable environment has been launched in this assessment. No server-side mutation, secret rotation, deployment, or browser session is claimed.

Operational boundary:
- Use a disposable execution target for validation only after its cost has been explicitly approved.
- Use least-privilege credentials and a restricted outbound network allowlist.
- Never place GitHub/Vercel/Auth0 tokens, browser cookies, `.env` values, or private-key material in source, research documents, logs, or BookPI events.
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

The previous Harvard-style citation consistency triage returned 14 flags for the English manuscript and 14 for the Spanish manuscript. These are automated review flags, **not 28 confirmed citation defects**. The notes supplied to the prior audit were derived from the English manuscript's references and reused for the Spanish draft, which may cause false positives or missed matches.

No citation should be edited from the aggregate counts alone. For each manuscript independently, retrieve item-level findings, normalize author/year/title/venue/DOI/URL, verify the source against the publisher/DOI record or full text, classify each item, correct only confirmed errors, then rerun the audit and record the disposition. If item-level results were not retained, rerun the audit to reconstruct them rather than inventing IDs or explanations.

## Undermind research imports

Seven selected research artifacts are versioned under `docs/research/undermind/`, with source/workspace provenance in their headers. This is a curated import, not a complete workspace export. Material screened for credential-shaped examples, private-key fields, personal data, or unclear rights remains excluded until redaction, licensing, privacy, and provenance review is recorded. An imported manuscript or architecture decision record does not prove implementation or production behavior.

## Current release decision

**Not verified as production-ready.** Vercel checks are failing and the relevant deployment logs are not accessible in the current scope; the GitHub Actions API returns no workflow runs; GitBook Git Sync is absent; and citation flags remain open for item-level adjudication. Reassess after exact-commit CI, Vercel build/runtime checks, GitBook sync/access verification, and academic citation review are complete.
