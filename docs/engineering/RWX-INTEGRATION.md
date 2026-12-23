# RWX integration for TAMV Online Network

## Scope

RWX is introduced as an additional remote execution and agent-feedback layer. It does not replace the existing GitHub Actions CI, Vercel deployment, PostgreSQL migration checks, or TAMV governance gates. The first workflow is intentionally non-deploying: it runs tests, TypeScript validation, and static governance/security audits only.

## Repository workflow

The RWX definition is `.rwx/ci.yml`. It supports:
- local runs that include uncommitted working-tree changes;
- pull-request runs against the exact commit SHA supplied by the GitHub event;
- independent test, typecheck, and governance/security tasks that RWX can schedule separately.

The workflow pins the TAMV toolchain versions declared by the repository: Node.js 24 and pnpm 12.16.1. Dependency installation uses the committed lockfile with `--frozen-lockfile`.

## First-time RWX organization setup

1. Confirm the RWX account belongs to the organization that will own TAMV runs and that its email is verified.
2. In a trusted terminal, install the CLI using the official [RWX CLI installation guide](https://www.rwx.com/docs/cli).
3. Authenticate with `rwx login`, select the intended organization, and verify it with `rwx whoami`.
4. Connect the GitHub repository to RWX using the official [GitHub integration guide](https://www.rwx.com/docs/getting-started/github). A public repository can be cloned without a repository token, but GitHub event triggers require the RWX GitHub integration to be configured.
5. Validate the workflow before enabling any required status check:
   ```bash
   rwx lint .rwx/ci.yml
   rwx run .rwx/ci.yml --open
   ```
6. Review every task result in RWX. Do not mark RWX as production-verified until the remote run succeeds on the target repository and branch.

## Coding-agent skill and feedback loop

Install the official RWX skill in the repository from the root directory:

```bash
rwx skill install
rwx skill status
```

The skill teaches supported coding agents to look up current RWX documentation, lint run definitions, launch runs, and iterate on failures. Use it for bounded engineering loops, for example:

```text
Fix the failing tests from this RWX run. Inspect the semantic test failures first,
make the smallest justified patch, rerun the relevant task, then rerun the full
workflow. Do not suppress tests, weaken governance gates, or claim success unless
the final run passes.
```

The skill is installed in the working copy by the CLI. Commit the generated skill files after reviewing them; do not fabricate or hand-copy a stale version of the vendor skill.

## MCP usage

RWX's hosted MCP server is intended for read-only inspection of runs, logs, artifacts, and documentation. It complements the CLI:
- use the CLI when the agent must launch a run using local, uncommitted changes;
- use hosted MCP when the agent only needs to inspect existing runs or search/read RWX documentation.

Follow the current [RWX MCP guide](https://www.rwx.com/docs/mcp). Do not assume MCP can synchronize local edits or launch new runs.

## Security and release policy

- Never commit `RWX_ACCESS_TOKEN`, personal access tokens, or service-account credentials.
- Give RWX tokens only the permissions required for the task; prefer a dedicated service account for shared automation.
- Do not expose production secrets to test tasks. The initial workflow intentionally declares no secrets.
- RWX results are evidence, not deployment authorization. Production deploys, database migrations, secret changes, and releases remain behind the existing TAMV approval/governance gates.
- Keep GitHub Actions as the baseline until RWX has passed several runs and its status checks have been reviewed.

## Verification status

Configuration committed here is a proposed integration until it has been linted and run against the connected RWX organization. Repository writes alone do not establish that the RWX account, GitHub app, organization permissions, or remote runners are configured.
