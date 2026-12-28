---
name: deploy-to-vercel
description: CROWN-governed Vercel preflight, secret scanning, project-link verification and production authorization checks.
allowed-tools: Bash(vercel:*) Bash(git:*)
---

# Deploy to Vercel Ω 5.0 — TAMV CROWN extension

Always run tools/vercel-crown-skill/scripts/preflight.py in audit mode before proposing a deployment. The preflight package never runs deploy or push commands.

- Scan for API keys, tokens, private keys and credential-bearing files without printing matched values.
- Verify the exact linked Vercel project and expected target before a deployment operation.
- Require a clean Git working tree or an explicitly reviewed diff; `--authorize-reviewed-diff` records operator intent only and is not authenticated review evidence.
- Treat a secret finding, project mismatch, missing push approval or missing production approval as DENY.
- Push and production promotion require separate, authenticated approval; command-line flags only record operator intent.
- A deploy request is not success. Verify deployment ID, URL, status and smoke-test results.
