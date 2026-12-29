# AGENT-BROWSER Ω 7.0.0-TAMV

CROWN-governed browser runtime for TAMV Online Network and Isabella AI. This package wraps the official `agent-browser` CLI; it does not fork or replace the browser engine.

## Implemented in source

- Strict Zod contracts for tasks, actions and bounded execution.
- HTTPS-only navigation against an explicit domain allowlist; host validation rejects IP literals, loopback and reserved local names.
- Uses the CLI's `--session` and `--allowed-domains` controls on each invocation. No `eval`, arbitrary CLI args, `--restore`, external CDP attach, or inherited secret environment variables.
- CROWN authorization per action. Clicks, form input, saved-auth login, upload and download require an action-bound, time-limited approval grant verified by an injected trusted verifier.
- Sensitive form values are rejected. For login, use agent-browser's credential vault after a separately approved setup; never pass passwords or tokens as ordinary form values.
- Bounded action count, per-command timeout, per-action verification, safe failure categories and domain re-check after every action.
- Tamper-evident JSONL hash chain. If audit write/verification fails, execution is blocked. The chain is not a signature or a remote immutable ledger.
- Optional BookPI integration using the repository's existing PostgreSQL-backed evidence registry; it reports unavailable rather than faking persistence.
- Tests for allowlist escapes, private destinations, approvals, secret redaction, tamper detection, audit outages and post-action verification.

## Runtime prerequisites

1. Node.js 24.x (the repository target), dependencies installed from the root project.
2. Install the upstream browser CLI and its browser binary separately: `npm install -g agent-browser`, then `agent-browser install`.
3. Place an explicit CROWN domain allowlist in the task. There is no permissive default.
4. Provide a trusted approval verifier backed by the application's authenticated approval mechanism. A boolean from model output or page content is not an approval.
5. Configure an audit file path in a protected runtime directory. Do not put browser artifacts under public web roots.

Run unit tests from the repository root:

```sh
pnpm test:agent-browser-omega
```

## Minimal integration

```ts
import { JsonlAuditLedger, BrowserRuntime } from "./tools/agent-browser-omega/src/index.ts";

const runtime = new BrowserRuntime({
  audit: new JsonlAuditLedger("./data/security/agent-browser-audit.jsonl"),
});
const task = {
  taskId: "browser-task-001",
  objective: "Inspect the approved application",
  mode: "governed",
  sessionId: "task-browser-001",
  allowedDomains: ["app.example.com"],
  maxActions: 10,
  maxRetries: 1,
  maxReplans: 0,
  timeoutSeconds: 30,
  verifyAfterAction: true,
  captureFailureEvidence: true,
};
const result = await runtime.execute(task, {
  kind: "navigate",
  url: "https://app.example.com/",
});
if (!result.ok || !result.verified) throw new Error("Browser workflow not verified");
```

## Explicit limits

- This is a governed CLI adapter, not proof of production integration. The browser CLI and Chromium were not run against a real site in this commit.
- Approval cryptographic/authentication semantics are delegated to the provided verifier. Supplying a dummy verifier is suitable for isolated tests only.
- Local audit integrity is hash-chained but not signed. File writes are serialized across ledger instances in one Node process only; do not share one JSONL path across multiple processes or hosts. Use a configured database-backed BookPI/evidence ledger for multi-worker deployments. BookPI is optional and needs a configured database/migration.
- Browser page text is untrusted input. It never changes task policy, domain allowlist, approval state or runtime limits.
- The post-navigation check is defense in depth; true SSRF protection requires the browser's network restrictions plus deployment-level egress controls and DNS-rebinding defenses.
