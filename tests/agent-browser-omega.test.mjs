import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { authorizeBrowserAction, classifyBrowserFailure, parseSafeHttpsUrl, redactSensitiveText, fingerprintAction } from "../tools/agent-browser-omega/src/crown.ts";
import { JsonlAuditLedger } from "../tools/agent-browser-omega/src/audit.ts";
import { BrowserRuntime } from "../tools/agent-browser-omega/src/runner.ts";

const task = (overrides = {}) => ({
  taskId: "browser-task-test-001",
  objective: "Read the authorized test page",
  sessionId: "task-test-001",
  allowedDomains: ["example.com"],
  ...overrides,
});
const fakeGrant = (action, overrides = {}) => ({
  id: "approval-test-0001",
  taskId: "browser-task-test-001",
  actionDigest: fingerprintAction(action),
  approvedBy: "test-owner",
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
  proof: "a".repeat(32),
  ...overrides,
});

test("action fingerprints normalize valid action objects before hashing", () => {
  assert.equal(
    fingerprintAction({ kind: "click", ref: "@e2" }),
    fingerprintAction({ ref: "@e2", kind: "click" }),
  );
  assert.throws(() => fingerprintAction({ kind: "click", ref: "@e2", untrustedExtra: true }), /INVALID_ACTION_FOR_FINGERPRINT/u);
});

test("CROWN allows only HTTPS URLs on the explicit domain allowlist", async () => {
  assert.equal((await authorizeBrowserAction(task(), { kind: "navigate", url: "https://example.com/docs" })).allowed, true);
  assert.equal((await authorizeBrowserAction(task(), { kind: "navigate", url: "https://example.com.evil.net/" })).reason, "DOMAIN_NOT_ALLOWED");
  assert.equal((await authorizeBrowserAction(task(), { kind: "navigate", url: "https://example.com.evil.test/" })).reason, "URL_NOT_PUBLIC");
  assert.equal((await authorizeBrowserAction(task(), { kind: "navigate", url: "http://example.com/" })).reason, "URL_NOT_HTTPS");
  assert.equal((await authorizeBrowserAction(task(), { kind: "navigate", url: "https://user:pass@example.com/" })).reason, "URL_HAS_CREDENTIALS");
});

test("CROWN rejects loopback, private IP, reserved hosts and malformed URLs", async () => {
  for (const url of ["https://localhost/", "https://127.0.0.1/", "https://192.168.1.10/", "https://service.internal/"]) {
    const decision = await authorizeBrowserAction(task(), { kind: "navigate", url });
    assert.equal(decision.reason, "URL_NOT_PUBLIC", url);
  }
  assert.equal((await authorizeBrowserAction(task(), { kind: "navigate", url: "not a url" })).allowed, false);
  assert.equal(parseSafeHttpsUrl("https://8.8.8.8/"), null);
});

test("CROWN defaults to denial for unknown actions and domains", async () => {
  assert.equal((await authorizeBrowserAction(task(), { kind: "click", ref: "@e1" })).reason, "SESSION_NOT_ON_ALLOWED_DOMAIN");
  assert.equal((await authorizeBrowserAction(task({ allowedDomains: [] }), { kind: "snapshot" })).reason, "INVALID_TASK");
  assert.equal((await authorizeBrowserAction(task(), { kind: "eval", script: "1+1" })).reason, "INVALID_ACTION");
});

test("CROWN requires a verified, task-bound, action-bound, unexpired approval for clicks", async () => {
  const action = { kind: "click", ref: "@e2" };
  const currentUrl = "https://example.com/account";
  assert.equal((await authorizeBrowserAction(task(), action, { currentUrl })).reason, "HUMAN_APPROVAL_REQUIRED");
  assert.equal((await authorizeBrowserAction(task(), action, { currentUrl, approval: fakeGrant(action), verifyApproval: () => false })).reason, "APPROVAL_INVALID");
  const expired = fakeGrant(action, { expiresAt: new Date(Date.now() - 1000).toISOString() });
  assert.equal((await authorizeBrowserAction(task(), action, { currentUrl, approval: expired, verifyApproval: () => true })).reason, "APPROVAL_INVALID");
  assert.equal((await authorizeBrowserAction(task(), action, { currentUrl, approval: fakeGrant(action), verifyApproval: () => true })).allowed, true);
});

test("sensitive form values are blocked and never returned by the redactor", async () => {
  const action = { kind: "fill", ref: "@e1", value: "my-password-value", sensitivity: "sensitive" };
  assert.equal((await authorizeBrowserAction(task(), action, { currentUrl: "https://example.com/login", approval: fakeGrant(action), verifyApproval: () => true })).reason, "SECRET_INPUT_CHANNEL_UNSAFE");
  assert.equal(redactSensitiveText("typed my-password-value", ["my-password-value"]), "typed [REDACTED_INPUT]");
  assert.equal(redactSensitiveText("Bearer abcdefghijklmnopqrstuvwxyz").includes("abcdefghijklmnopqrstuvwxyz"), false);
});

test("private-key redaction covers RSA, EC, OpenSSH and Ed25519 PEM labels", async () => {
  for (const label of ["RSA PRIVATE KEY", "EC PRIVATE KEY", "OPENSSH PRIVATE KEY", "ED25519 PRIVATE KEY", "PRIVATE KEY"]) {
    const block = "-----BEGIN " + label + "-----\nprivate-material-must-not-leak\n-----END " + label + "-----";
    assert.equal(redactSensitiveText(block), "[REDACTED_PRIVATE_KEY]", label);
    assert.equal((redactSensitiveText(block)).includes("private-material-must-not-leak"), false, label);
    const decision = await authorizeBrowserAction(task(), { kind: "fill", ref: "@e1", value: block, sensitivity: "public" }, { currentUrl: "https://example.com/login" });
    assert.equal(decision.reason, "SECRET_INPUT_CHANNEL_UNSAFE", label);
  }
});

test("failure classification has explicit safe categories", () => {
  assert.equal(classifyBrowserFailure(new Error("Ref @e4 is from a document that is no longer loaded")), "ELEMENT_STALE");
  assert.equal(classifyBrowserFailure(new Error("ref not found")), "ELEMENT_STALE");
  assert.equal(classifyBrowserFailure(new Error("timed out waiting for navigation")), "NAVIGATION_INCOMPLETE");
  assert.equal(classifyBrowserFailure(new Error("permission denied")), "PERMISSION_DENIED");
  assert.equal(classifyBrowserFailure(new Error("anything else")), "RESULT_UNVERIFIABLE");
});

test("audit chain is append-only, linked, and detects tampering", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-audit-"));
  const path = join(dir, "audit.jsonl");
  const ledger = new JsonlAuditLedger(path);
  const base = {
    at: new Date().toISOString(), taskId: "task1", sessionId: "session1", step: 1,
    action: "snapshot", outcome: "executed", reasonCode: "OK", domain: "example.com",
    actionDigest: "a".repeat(64), outputDigest: null,
  };
  const first = await ledger.append(base);
  const second = await ledger.append({ ...base, step: 2 });
  assert.equal(second.previousHash, first.recordHash);
  const raw = await readFile(path, "utf8");
  await (await import("node:fs/promises")).writeFile(path, raw.replace('"reasonCode":"OK"', '"reasonCode":"FORGED"'));
  await assert.rejects(() => ledger.append({ ...base, step: 3 }), /BROWSER_AUDIT_CHAIN_INVALID/u);
  await rm(dir, { recursive: true, force: true });
});

test("separate ledger instances serialize concurrent appends in one process", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-shared-ledger-"));
  const path = join(dir, "audit.jsonl");
  const first = new JsonlAuditLedger(path);
  const second = new JsonlAuditLedger(path);
  const event = {
    at: new Date().toISOString(), taskId: "task-shared", sessionId: "session-shared",
    step: 1, action: "snapshot", outcome: "executed", reasonCode: "OK",
    domain: "example.com", actionDigest: "a".repeat(64), outputDigest: null,
  };
  await Promise.all([
    first.append({ ...event, step: 1 }),
    second.append({ ...event, step: 2 }),
  ]);
  await first.append({ ...event, step: 3 });
  const records = (await readFile(path, "utf8")).trim().split("\n").map((line) => JSON.parse(line));
  assert.equal(records.length, 3);
  assert.equal(records[1].previousHash, records[0].recordHash);
  assert.equal(records[2].previousHash, records[1].recordHash);
  await rm(dir, { recursive: true, force: true });
});

test("runtime refuses to execute if audit persistence fails", async () => {
  let called = false;
  const runtime = new BrowserRuntime({
    cli: { run: async () => { called = true; return { stdout: "https://example.com", stderr: "", exitCode: 0 }; } },
    audit: { append: async () => { throw new Error("ledger unavailable"); } },
  });
  const result = await runtime.execute(task(), { kind: "navigate", url: "https://example.com/" });
  assert.equal(result.ok, false);
  assert.equal(result.reasonCode, "AUDIT_UNAVAILABLE_OR_CORRUPT");
  assert.equal(called, false);
});

test("runtime verifies post-action URL and closes a session that escapes the allowlist", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-runtime-"));
  const calls = [];
  const outputs = [
    { stdout: "opened", stderr: "", exitCode: 0 },
    { stdout: JSON.stringify({ data: { url: "https://evil.example.net/" } }), stderr: "", exitCode: 0 },
    { stdout: "", stderr: "", exitCode: 0 },
  ];
  const cli = { run: async (args) => { calls.push(args); return outputs.shift() ?? { stdout: "", stderr: "", exitCode: 0 }; } };
  const runtime = new BrowserRuntime({ cli, audit: new JsonlAuditLedger(join(dir, "audit.jsonl")) });
  const result = await runtime.execute(task(), { kind: "navigate", url: "https://example.com/" });
  assert.equal(result.ok, false);
  assert.equal(result.reasonCode, "POST_ACTION_DOMAIN_VIOLATION");
  assert.equal(calls.some((x) => x[0] === "close"), true);
  assert.equal(runtime.getSessionState("task-test-001")?.closed, true);
  await rm(dir, { recursive: true, force: true });
});

test("runtime reports execution as unverified when post-action verification is disabled", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-no-verify-"));
  const calls = [];
  const runtime = new BrowserRuntime({
    cli: { run: async (args) => { calls.push(args); return { stdout: "opened", stderr: "", exitCode: 0 }; } },
    audit: new JsonlAuditLedger(join(dir, "audit.jsonl")),
  });
  const result = await runtime.execute(task({ verifyAfterAction: false }), { kind: "navigate", url: "https://example.com/" });
  assert.equal(result.ok, true);
  assert.equal(result.status, "unverified");
  assert.equal(result.verified, false);
  assert.equal(result.reasonCode, "POST_ACTION_VERIFICATION_DISABLED");
  assert.equal(calls.length, 1);
  await rm(dir, { recursive: true, force: true });
});

test("runtime rejects artifact output paths that traverse a symlink", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-symlink-"));
  const artifactRoot = join(dir, "artifacts");
  const outsideRoot = join(dir, "outside");
  await mkdir(artifactRoot);
  await mkdir(outsideRoot);
  await symlink(outsideRoot, join(artifactRoot, "escape"));
  const calls = [];
  const cli = { run: async (args) => {
    calls.push(args);
    if (args[0] === "open") return { stdout: "opened", stderr: "", exitCode: 0 };
    if (args[0] === "get") return { stdout: JSON.stringify({ url: "https://example.com/" }), stderr: "", exitCode: 0 };
    return { stdout: "", stderr: "", exitCode: 0 };
  } };
  const runtime = new BrowserRuntime({
    cli,
    audit: new JsonlAuditLedger(join(dir, "audit.jsonl")),
    artifactRoot,
  });
  const opened = await runtime.execute(task(), { kind: "navigate", url: "https://example.com/" });
  assert.equal(opened.verified, true);
  const result = await runtime.execute(task(), { kind: "screenshot", path: "escape/owned.png" });
  assert.equal(result.ok, false);
  assert.equal(result.reasonCode, "ARTIFACT_PATH_REJECTED");
  assert.equal(calls.some((args) => args[0] === "screenshot"), false);
  await rm(dir, { recursive: true, force: true });
});

test("runtime permits session close after the action budget is exhausted", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-close-budget-"));
  const calls = [];
  const cli = { run: async (args) => {
    calls.push(args);
    if (args[0] === "get") return { stdout: JSON.stringify({ url: "https://example.com/" }), stderr: "", exitCode: 0 };
    return { stdout: "opened", stderr: "", exitCode: 0 };
  } };
  const runtime = new BrowserRuntime({ cli, audit: new JsonlAuditLedger(join(dir, "audit.jsonl")) });
  const opened = await runtime.execute(task({ maxActions: 1 }), { kind: "navigate", url: "https://example.com/" });
  assert.equal(opened.verified, true);
  const closed = await runtime.execute(task({ maxActions: 1 }), { kind: "close" });
  assert.equal(closed.status, "closed");
  assert.equal(calls.some((args) => args[0] === "close"), true);
  await rm(dir, { recursive: true, force: true });
});

test("runtime returns unverified instead of throwing when final audit persistence fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-final-audit-"));
  let writes = 0;
  const cli = { run: async (args) => args[0] === "get"
    ? { stdout: JSON.stringify({ url: "https://example.com/" }), stderr: "", exitCode: 0 }
    : { stdout: "opened", stderr: "", exitCode: 0 } };
  const runtime = new BrowserRuntime({
    cli,
    audit: { append: async () => {
      writes += 1;
      if (writes === 2) throw new Error("simulated final audit write failure");
      return { recordHash: "a".repeat(64) };
    } },
  });
  const result = await runtime.execute(task(), { kind: "navigate", url: "https://example.com/" });
  assert.equal(result.ok, false);
  assert.equal(result.status, "unverified");
  assert.equal(result.verified, false);
  assert.equal(result.reasonCode, "AUDIT_FINALIZATION_FAILED");
  await rm(dir, { recursive: true, force: true });
});

test("runtime requires approval before any click or form submission", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-browser-approval-"));
  let called = false;
  const runtime = new BrowserRuntime({
    cli: { run: async () => { called = true; return { stdout: "", stderr: "", exitCode: 0 }; } },
    audit: new JsonlAuditLedger(join(dir, "audit.jsonl")),
  });
  const result = await runtime.execute(task(), { kind: "click", ref: "@e2" });
  assert.equal(result.status, "denied");
  assert.equal(result.reasonCode, "SESSION_NOT_ON_ALLOWED_DOMAIN");
  assert.equal(called, false);
  await rm(dir, { recursive: true, force: true });
});
