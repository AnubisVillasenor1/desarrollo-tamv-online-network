# Vercel, Gateway, GitHub and GitBook integration assessment

**Assessment date:** 29 December 2026  
**Canonical repository:** [AnubisVillasenor1/desarrollo-tamv-online-network](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network)  
**Base commit audited:** `356590aa5dbe4082914e0e6847c15293ba0d6b0f`  
**Evidence rule:** connector availability, source files, and configuration metadata are not proof of a working integration.

## GitHub Actions / CI

The repository is public and the selected GitHub connection has administrative/write permissions. The default branch is `main`; the branches API reports `protected: false`. The detailed branch-protection endpoint returned 403 to the integration, so the required-review/check rules could not be read. The paginated branch query returned only `main`.

Exact-commit workflow results:

| Workflow | Run | Result |
|---|---:|---|
| Isabella CI | 680 | success |
| Quarantine Guard | 405 | success |
| Secret scanning | 2913 | success |
| CodeQL | 2910 | success |
| License, SBOM and release evidence | 956 | failure in `Run tests`; typecheck/build skipped |
| CI | 3065 | queued at query time |

Dependency audit and SPDX/CycloneDX SBOM jobs succeeded in the License/SBOM workflow. The main job failed during tests; no root cause is asserted without the failed-step log. Review [GitHub Actions](https://github.com/AnubisVillasenor1/desarrollo-tamv-online-network/actions), reproduce the failure, then rerun tests, typecheck and build on the same candidate SHA.

**Required:** protect `main`, require relevant CI checks, require review where available, and prohibit force-push to the protected branch. Do not treat a green individual workflow as proof the full release gate passed.

## Vercel

The visible team is `TAMV Online Network`, slug `tamvonlinenetwork`, ID `team_QbYxBq0wdGuWTaCKV6U5TL2N`, plan Hobby.

- Listing projects for this team and the personal account returned zero projects.
- Looking up the previously recorded project ID `prj_eEEYjFykICboiB78FpVPTPc07fNa` returned 404 `Project not found`.
- Listing deployments for that project ID returned 403 permission denied.
- The project-to-repository link, environment variables, active deployment, logs and production health are therefore not verified. This indicates an access/scope or resource-identification discrepancy; it does not prove the project was deleted.

A temporary one-time team consent link is generated through the Vercel connector and expires after 10 minutes. An authorized team member must open it, review permissions and approve; after that, repeat project discovery using the same connection. If the link expires or has already been used, generate a fresh request through the connector. Never commit the link to documentation. Do not modify production aliases, domains, secrets, environment variables or deployments until the exact project and failure cause are verified.

Earlier records list [desarrollo-tamv-online-network.vercel.app](https://desarrollo-tamv-online-network.vercel.app/) and [desarrollo-tamv-online-network-wily.vercel.app](https://desarrollo-tamv-online-network-wily.vercel.app/). Their current health is not certified by this audit.

## Gateway / SSH

The Gateway connection reports balance US$0.00, zero included browser minutes/data, and zero registered servers. No TAMV SSH host, shell target or remote deployment target is registered.

Therefore the SSH route is **not configured or verified through this connection**. The current allowance does not provide free browser time; do not claim free remote execution. To enable SSH, register an authorized host and verify its identity, endpoint, network reachability, user privileges and least-privilege scope. Begin with a read-only health/capability inspection. Do not share private keys in chat or source control. Browser or Cloud Execution must follow the current quote/approval requirements.

## GitBook

Organization `TAMV ONLINE` (`k2PSN3uI1X37rXJYjVo9`) is accessible. Private space `TAMV ONLINE` (`W6XIbExrClPBV8IEKJwq`) has edit and change-request permissions and two root pages in its current revision. The organization returned no published sites and Git Sync is not configured/verified.

A documentation change request #6 is being prepared in the private space. This does not publish a public documentation website or configure GitHub synchronization. Keep GitHub as the canonical versioned source. Before publication/sync, confirm repository, branch, root path, visibility, licensing, privacy and review policy; then verify imported content against the Git SHA.

- [Private GitBook space](https://app.gitbook.com/o/k2PSN3uI1X37rXJYjVo9/s/W6XIbExrClPBV8IEKJwq/)
- [GitBook change request #6](https://app.gitbook.com/o/k2PSN3uI1X37rXJYjVo9/s/W6XIbExrClPBV8IEKJwq/~/changes/5nfL06DrP5CdD0WH8n6D/)

## Undermind research and implementation

The main Undermind workspace [TAMV Online Network — research and production evolution](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53) reports 175 files and 20 deep searches. The search [Production-grade AI Gateway systems and native TAMV gateway architecture](https://app.undermind.ai/projects/35383148-1cf7-4662-8e78-a2ce27051a53?path=%2Finvestigacion-integral%2Ffederacion%2FProduction-grade%20AI%20Gateway%20systems%20and%20native%20TAMV%20gateway%20architecture) completed on 18 December 2026.

Seven selected research artifacts are versioned in `docs/research/undermind/`. This is a curated import, not a full export. The Undermind sync adapter exists, but the source endpoint/token are not configured or verified. See [research provenance](../research/README.md) and [gateway implementation roadmap](../research/undermind/PRODUCTION-AI-GATEWAY-IMPLEMENTATION.md).

The roadmap converts research into acceptance criteria for trusted identity/tenant context, policy-bound routing and fallback, brokered credentials, MCP effect authorization, durable BookPI/MSR evidence, usage/budget controls, federation/revocation, adversarial testing, shadow mode and controlled release. It does not claim that all of these controls are implemented.

Structured review/debugging principles from Compound Engineering were applied to the accessible evidence: explicit scope, per-component evidence, regression awareness, acceptance gates and coverage limitations. This connector-only workflow did not provide a local checkout for the full multi-agent review workflow or execution of project commands; no such run is claimed.

## Auth0 agent skills

The repository's Auth0 agent-skill setup is developer guidance only. It does not configure an Auth0 tenant, change runtime authentication, or replace Better Auth. Runtime identity migration requires a separate architecture/security decision and rollback plan.

## Academic Writing Toolkit

Historical citation-audit tool outputs reported 14 flags per manuscript on 13 December, then 23 flags per full English/Spanish manuscript and 21 per body-only version on 15 December. These are tool outputs, not confirmed defect counts. Controlled tests reproduced multi-source matching and parsing limitations; DOI/title/author/venue metadata and claim-level support still need human review. The FAIR passage in the manuscripts describes a target to assess, not completed compliance.

Reports remain in [citation QA follow-up](../research/reviews/academic-writing-toolkit-citation-audit-2026-12-15.md) and [historical citation audit](../research/reviews/academic-writing-toolkit-citation-audit-2026-12-13.md).

## Release decision

**Not verified as production-ready.**

P0:
1. Diagnose/fix the exact-commit test failure; obtain green tests, typecheck and build.
2. Authorize the correct Vercel team/project and inspect deployment events/logs.
3. Protect `main` and require CI checks.
4. Register and validate an authorized SSH host if remote operations are required.
5. Configure GitBook Git Sync or explicitly choose a private-only workflow.
6. Convert research recommendations into code, regression tests and evidence before declaring implementation complete.
