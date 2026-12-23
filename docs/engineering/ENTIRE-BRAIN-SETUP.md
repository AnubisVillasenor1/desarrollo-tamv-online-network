# Entire CLI and Brain setup for TAMV

This procedure is intended for a trusted local clone of `AnubisVillasenor1/desarrollo-tamv-online-network`. Run it in Ubuntu under WSL 2 or another supported Linux/macOS terminal, **not** from `C:\\Windows\\System32`.

## Safety and scope

- Preserve all existing work. Do not run `git reset --hard`, `git clean`, or overwrite existing agent instructions.
- `entire brain setup` builds the repository brain and may use compute/tokens. Review the CLI prompts before approving.
- `entire brain connect` connects this repository to a hosted Entire Brain. It may require an Entire account, authentication, and a hosted brain/project. Do not change the GitHub origin to an `entire://` remote unless explicitly choosing Entire-hosted repository mirroring.
- A GitHub `origin` alone does not prove a hosted brain is connected.

## Install and authenticate

From Ubuntu:

```bash
curl -fsSL https://entire.com/install.sh | bash
exec "$SHELL" -l
entire version
entire login
entire auth status
```

Install the Brain plugin through the requested Entire CLI command:

```bash
entire plugin install brain
entire plugin list
entire plugin doctor
entire plugin info brain
```

If the plugin index cannot resolve `brain`, use the official Brain installer, which verifies release checksums and registers the plugin:

```bash
curl -fsSL https://raw.githubusercontent.com/entireio/entire-brain/main/scripts/get-brain.sh | bash
```

Install Graph for code-aware retrieval:

```bash
entire plugin install graph
entire graph version
```

## Enable and initialize this repository

First verify the repository path and Git remote:

```bash
cd ~/desarrollo-tamv-online-network
git rev-parse --show-toplevel
git status --short --branch
git remote -v
```

If the clone is not at that path, `cd` to the actual clone location instead. Do not clone a second copy over an existing working tree.

Enable Entire for the coding agent you actually use. Choose only one supported agent identifier that matches your environment; examples:

```bash
entire enable --agent codex
# or: entire enable --agent claude-code
# or: entire enable --agent opencode
```

Then initialize the local brain and repository guidance:

```bash
entire brain setup
entire brain status
entire brain overview
entire status --detailed
```

Review the proposed token/compute use when prompted. Do not assume the brain is populated merely because setup exits successfully; inspect status and the overview output.

## Connect to a hosted brain

Only after signing in and confirming that the intended hosted Entire project/brain exists:

```bash
entire brain connect
entire brain status
```

Follow the interactive prompts and confirm the target project/repository before accepting. If the command says a hosted brain is unavailable, create/select it in Entire's web UI first, then rerun connect. Do not substitute `git remote set-url origin` or create an `entire://` origin as a workaround.

## Verification

Run:

```bash
entire auth status
entire plugin list
entire brain status --json
entire status --detailed
git status --short --branch
```

Completion criteria:
- Entire CLI is on PATH and authenticated.
- Brain and Graph plugin versions are visible.
- Brain status reports a usable local index.
- If hosted connection was requested, status confirms the hosted connection.
- Git status shows only expected changes; no unrelated files or secrets are staged.

If a command fails, capture its complete output and stop before changing remotes or Git hooks. This guide describes the required procedure; it is not evidence that local installation, login, brain setup, or hosted connection has already run.
