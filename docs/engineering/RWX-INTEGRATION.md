# RWX and Captain integration for TAMV Online Network

## Scope

RWX is an additional remote execution and agent-feedback layer. Captain wraps TAMV's existing Node.js test runner to publish test-result data and provide failure insights. Neither replaces the existing GitHub Actions CI, Vercel deployment, PostgreSQL migration checks, or TAMV governance gates.

The first workflow is intentionally non-deploying: it runs regression tests, TypeScript validation, and static governance/security audits. It does not run production migrations or access production secrets.

## Repository workflow

- RWX definition: `.rwx/ci.yml`.
- Captain CLI suite configuration for local use: `.captain/config.yml`.
- Entire Brain local setup guide: `docs/engineering/ENTIRE-BRAIN-SETUP.md`.
- The workflow pins Node.js 24.12.0 and pnpm 12.16.1 and installs dependencies with `--frozen-lockfile`.
- The test task generates the Isabella corpus, then runs the native Node.js test runner through Captain using the JUnit XML reporter. Captain also writes its RWX v1 JSON summary artifact.
- The existing `pnpm test` command remains unchanged for developers and the existing CI.

## Captain feature boundaries

Captain supports native integrations for several JavaScript frameworks, but TAMV currently uses Node's built-in `node:test` runner. This configuration uses Captain's generic JUnit ingestion to publish test results. It does **not** claim native Node.js test-runner integration.

Before enabling targeted retries or partitioning, implement and validate a retry/partition adapter for this runner. Captain's custom-framework retry flow requires an explicit retry command that can read Captain's filtered RWX v1 JSON result document and rerun only the named failing tests. Do not configure retries with a command that simply reruns the entire suite or ignores the failure list. Quarantine behavior and test identity must also be verified against actual Captain results before relying on them for CI decisions.

## First-time RWX organization setup

1. Confirm the RWX account belongs to the intended organization and the account is verified.
2. Install the CLI using the official [RWX CLI installation guide](https://www.rwx.com/docs/cli).
3. Authenticate and verify the selected organization:
   ```bash
   rwx login
   rwx whoami
   ```
4. Connect the GitHub repository to RWX using the official [GitHub integration guide](https://www.rwx.com/docs/getting-started/github). GitHub event triggers require the integration to be configured.
5. Validate before enabling required status checks:
   ```bash
   rwx lint .rwx/ci.yml
   rwx run .rwx/ci.yml --open
   ```
6. Inspect each task's logs and results. Do not mark RWX as production-verified until a remote run succeeds on the intended repository and branch.

## RWX coding-agent skill

From the repository root in a trusted terminal:

```bash
rwx skill install
rwx skill status
```

Review any generated skill files before committing them. Do not hand-copy a stale vendor skill. The skill can guide an agent through bounded diagnostic loops, but it does not replace code review or the existing governance gates.

Example task prompt:

```text
Diagnose the failing RWX tasks from their logs. Identify the first causal error,
make the smallest justified code or configuration change, rerun the relevant
task, and then rerun the full workflow. Do not suppress tests, weaken governance
checks, or claim success unless the final run passes.
```

## MCP usage

RWX's hosted MCP server is for inspecting runs, logs, artifacts, and documentation. Use the CLI to launch a run that must include local uncommitted changes. Do not assume a read-only MCP connection can synchronize local edits or start new runs. Follow the current [RWX MCP guide](https://www.rwx.com/docs/mcp).

## Entire Brain

Use the procedure in [ENTIRE-BRAIN-SETUP.md](ENTIRE-BRAIN-SETUP.md). The Entire CLI and Brain setup must run in the user's local trusted repository because they install local binaries, configure Git/agent hooks, build local indexes, and may require interactive authentication or approval for compute/token use. Repository documentation is not evidence that those local commands have completed.

## Security and release policy

- Never commit `RWX_ACCESS_TOKEN`, personal access tokens, or service-account credentials.
- Grant RWX only the permissions required for the task; prefer a dedicated service account for shared automation.
- Do not expose production secrets to test tasks. The initial workflow declares no secrets.
- RWX/Captain results are evidence, not deployment authorization. Production deploys, database migrations, secret changes, and releases remain behind existing TAMV approval and governance gates.
- Keep GitHub Actions as the baseline until RWX has passed several runs and the status checks have been reviewed.

## Verification status

The repository configuration is committed on this feature branch, but it remains **unverified** until the RWX CLI lints the workflow and a remote run completes. The Captain integration also needs a real run to confirm that the pinned Captain CLI, Node's JUnit output, and RWX runner image interoperate. No local RWX run, Captain run, Entire CLI installation, Entire Brain setup, or hosted Brain connection is claimed by this document.
