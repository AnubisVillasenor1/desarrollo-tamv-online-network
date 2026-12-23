# TAMV Governance Gate

A dependency-free JavaScript GitHub Action for TAMV workflows. It applies a fail-closed capability allowlist, requires explicit approval for sensitive capabilities, and writes a SHA-256 audit receipt.

This is an independent TAMV implementation inspired by EDDI's documented emphasis on bounded agent capabilities, human-in-the-loop approvals, and audit trails. It does not copy EDDI source code or claim compatibility with EDDI's Java/Quarkus runtime.

## Security contract

- Default deny: malformed policy, missing capability, unlisted capability, invalid mode, or missing required approval fails the step.
- No command execution: the action only decides and emits outputs. It does not run arbitrary commands, deploy, publish, or grant GitHub token permissions.
- Explicit policy: allowedCapabilities is mandatory. requireApprovalFor is optional and defaults to an empty list.
- Approval is not self-authenticating: approval-granted must be wired to a trusted GitHub Environment approval or another protected workflow condition. Never set it from untrusted pull-request input.
- Audit receipt: records workflow/run/ref/commit/actor, decision, reason, policy digest, and timestamp. It never dumps environment variables or secrets.
- Integrity scope: SHA-256 detects changes relative to the recorded digest; it is not a digital signature, external timestamp, or immutable ledger.
- Platform compatibility: Node.js 24 runtime; no hard-coded api.github.com URL or OS-specific shell dependency.

## Inputs

| Input | Required | Default | Meaning |
| --- | --- | --- | --- |
| capability | yes | — | Named operation such as test, publish, deploy |
| policy-json | yes | — | JSON with allowedCapabilities and optional requireApprovalFor |
| approval-granted | no | false | Trusted approval signal |
| mode | no | enforce | enforce or dry-run; dry-run never grants permission |
| audit-directory | no | .tamv/audit | Relative path inside workspace |

## Outputs

- decision: allow, deny, would_allow, or would_deny
- allowed: true only for an enforced allow decision
- receipt-path: workspace-relative JSON receipt path
- receipt-sha256: SHA-256 digest of the exact receipt bytes

## Usage

```yaml
permissions:
  contents: read

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Evaluate test capability
        id: gate
        uses: ./.depot/actions/tamv-governance-gate
        with:
          capability: test
          policy-json: '{"allowedCapabilities":["test","publish"],"requireApprovalFor":["publish"]}'
      - name: Run permitted tests
        if: steps.gate.outputs.allowed == 'true'
        run: pnpm test
      - name: Upload audit receipt
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: tamv-governance-receipt
          path: .tamv/audit/
          if-no-files-found: error
          retention-days: 14
```

For sensitive operations, protect the job using a GitHub Environment with required reviewers before passing approval-granted=true. Never infer approval from branch names, PR comments, or untrusted workflow inputs.

## Versioning and distribution

This is a repository-local action, so consumers reference it at a repository commit. Before external distribution, validate it on Linux, Windows, and macOS, then create a tagged release and pin consumers to a full commit SHA. Follow the repository's immutable-release policy.
