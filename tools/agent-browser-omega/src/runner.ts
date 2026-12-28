import { lstat, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { JsonlAuditLedger, hashAuditOutput, type BrowserAuditEvent } from "./audit.ts";
import type { BrowserCli, CliResult } from "./cli.ts";
import { AgentBrowserCli } from "./cli.ts";
import {
  authorizeBrowserAction, classifyBrowserFailure, domainIsAllowed, isReadOnlyAction,
  parseSafeHttpsUrl, redactSensitiveText, type AuthorizationContext, type PolicyDecision,
} from "./crown.ts";
import { ApprovalGrantSchema, BrowserActionSchema, BrowserTaskSchema, type ApprovalGrant, type BrowserAction, type BrowserTask } from "./contracts.ts";

export interface BrowserRunOptions {
  approval?: unknown;
  verifyApproval?: (grant: ApprovalGrant) => Promise<boolean> | boolean;
}

export interface BrowserRuntimeDependencies {
  cli?: BrowserCli;
  audit: JsonlAuditLedger;
  now?: () => Date;
  artifactRoot?: string;
  uploadRoot?: string;
}

export interface BrowserExecutionResult {
  ok: boolean;
  status: "completed" | "denied" | "failed" | "unverified" | "closed";
  taskId: string;
  step: number;
  action: string;
  reasonCode: string;
  verified: boolean;
  output: string;
  decision?: PolicyDecision;
  auditHash?: string;
}

interface SessionState {
  taskId: string;
  currentUrl: string | null;
  steps: number;
  closed: boolean;
}

function urlFromCli(result: CliResult): string | null {
  const raw = result.stdout.trim();
  const tryParse = (value: unknown, depth = 0): string | null => {
    if (depth > 6 || value === null || typeof value !== "object") return null;
    const item = value as Record<string, unknown>;
    for (const key of ["url", "currentUrl", "current_url", "href"]) {
      if (typeof item[key] === "string" && /^https?:/iu.test(item[key] as string)) return item[key] as string;
    }
    for (const value of Object.values(item)) {
      const found = tryParse(value, depth + 1);
      if (found) return found;
    }
    return null;
  };
  try {
    const parsed = JSON.parse(raw) as unknown;
    const found = tryParse(parsed);
    if (found) return found;
  } catch { /* CLI may emit a plain URL */ }
  const match = raw.match(/https?:\/\/[^\s"'<>]+/iu);
  return match?.[0]?.replace(/[),.;]+$/u, "") ?? null;
}

async function commandFor(action: BrowserAction, artifactRoot: string, uploadRoot: string): Promise<string[]> {
  switch (action.kind) {
    case "navigate": return ["open", action.url];
    case "snapshot": return ["snapshot"];
    case "get_url": return ["get", "url"];
    case "screenshot": return ["screenshot", action.path ? await rootedOutput(artifactRoot, action.path) : ""];
    case "back": return ["back"];
    case "forward": return ["forward"];
    case "reload": return ["reload"];
    case "scroll": return ["scroll", action.direction, String(action.amount)];
    case "hover": return ["hover", action.ref];
    case "click": return ["click", action.ref, "--observe"];
    case "fill": return ["fill", action.ref, action.value, "--observe"];
    case "type": return ["type", action.ref, action.value, "--observe"];
    case "select": return ["select", action.ref, action.value, "--observe"];
    case "auth_login": return ["auth", "login", action.profile];
    case "upload": return ["upload", action.ref, await rootedInput(uploadRoot, action.filePath)];
    case "download": return ["download", action.ref, await rootedOutput(artifactRoot, action.fileName)];
    case "close": return ["close"];
  }
}

async function rootedOutput(root: string, relativePath: string): Promise<string> {
  if (isAbsolute(relativePath) || relativePath.includes("\0") || relativePath.split(/[\\/]/u).some((part) => part === "..")) {
    throw new Error("ARTIFACT_PATH_MUST_BE_RELATIVE");
  }
  const configuredRoot = resolve(root);
  let rootStat: Awaited<ReturnType<typeof lstat>>;
  try { rootStat = await lstat(configuredRoot); } catch { throw new Error("ARTIFACT_ROOT_NOT_TRUSTED_DIRECTORY"); }
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error("ARTIFACT_ROOT_NOT_TRUSTED_DIRECTORY");
  const base = await realpath(configuredRoot);
  const candidate = resolve(base, relativePath);
  const rel = relative(base, candidate);
  if (!rel || rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) {
    throw new Error("ARTIFACT_PATH_OUTSIDE_ROOT");
  }

  // Existing parent directories must be real directories, not symlinks.
  // The protected artifact root must not be writable by untrusted principals.
  const segments = rel.split(sep);
  let cursor = base;
  for (const segment of segments.slice(0, -1)) {
    cursor = resolve(cursor, segment);
    let parentStat: Awaited<ReturnType<typeof lstat>>;
    try { parentStat = await lstat(cursor); } catch { throw new Error("ARTIFACT_PATH_PARENT_NOT_TRUSTED"); }
    if (parentStat.isSymbolicLink() || !parentStat.isDirectory()) {
      throw new Error("ARTIFACT_PATH_PARENT_NOT_TRUSTED");
    }
    const resolvedParent = await realpath(cursor);
    const parentRel = relative(base, resolvedParent);
    if (parentRel === ".." || parentRel.startsWith(".." + sep) || isAbsolute(parentRel)) {
      throw new Error("ARTIFACT_PATH_OUTSIDE_ROOT");
    }
  }

  try {
    const targetStat = await lstat(candidate);
    if (targetStat.isSymbolicLink() || !targetStat.isFile()) throw new Error("ARTIFACT_TARGET_NOT_REGULAR_FILE");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return candidate;
}

async function rootedInput(root: string, relativePath: string): Promise<string> {
  if (isAbsolute(relativePath)) throw new Error("UPLOAD_PATH_MUST_BE_RELATIVE");
  const base = await realpath(resolve(root));
  const candidate = await realpath(resolve(base, relativePath));
  const rel = relative(base, candidate);
  if (rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel)) throw new Error("UPLOAD_PATH_OUTSIDE_ROOT");
  const stat = await lstat(candidate);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("UPLOAD_SOURCE_NOT_REGULAR_FILE");
  return candidate;
}

function isAllowedCurrentUrl(raw: string | null, task: BrowserTask): boolean {
  if (!raw) return false;
  const safe = parseSafeHttpsUrl(raw);
  return Boolean(safe && domainIsAllowed(safe.hostname, task));
}

function eventFor(
  task: BrowserTask, step: number, action: BrowserAction, outcome: BrowserAuditEvent["outcome"],
  reasonCode: string, domain: string | null, output: string, at: string,
): BrowserAuditEvent {
  return {
    at, taskId: task.taskId, sessionId: task.sessionId, step,
    action: action.kind, outcome, reasonCode, domain,
    actionDigest: (awaitlessDigest(JSON.stringify(action))),
    outputDigest: hashAuditOutput(output),
  };
}

function awaitlessDigest(value: string): string {
  // SHA-256 only; the plaintext action/value is never written to the audit record.
  const { createHash } = requireCrypto();
  return createHash("sha256").update(value).digest("hex");
}

function requireCrypto(): typeof import("node:crypto") {
  return cryptoModule;
}
import * as cryptoModule from "node:crypto";

export class BrowserRuntime {
  private readonly cli: BrowserCli;
  private readonly audit: JsonlAuditLedger;
  private readonly now: () => Date;
  private readonly artifactRoot: string;
  private readonly uploadRoot: string;
  private readonly sessions = new Map<string, SessionState>();

  constructor(dependencies: BrowserRuntimeDependencies) {
    this.cli = dependencies.cli ?? new AgentBrowserCli();
    this.audit = dependencies.audit;
    this.now = dependencies.now ?? (() => new Date());
    this.artifactRoot = resolve(dependencies.artifactRoot ?? "./data/browser-artifacts");
    this.uploadRoot = resolve(dependencies.uploadRoot ?? "./data/browser-uploads");
  }

  async execute(rawTask: unknown, rawAction: unknown, options: BrowserRunOptions = {}): Promise<BrowserExecutionResult> {
    const parsedTask = BrowserTaskSchema.safeParse(rawTask);
    const parsedAction = BrowserActionSchema.safeParse(rawAction);
    if (!parsedTask.success || !parsedAction.success) {
      return { ok: false, status: "denied", taskId: "invalid", step: 0, action: "invalid", reasonCode: "INVALID_CONTRACT", verified: false, output: "" };
    }
    const task = parsedTask.data;
    const action = parsedAction.data;
    let state = this.sessions.get(task.sessionId);
    if (!state || state.taskId !== task.taskId) {
      state = { taskId: task.taskId, currentUrl: null, steps: 0, closed: false };
      this.sessions.set(task.sessionId, state);
    }
    if (state.closed && action.kind !== "close") {
      return { ok: false, status: "denied", taskId: task.taskId, step: state.steps, action: action.kind, reasonCode: "SESSION_CLOSED", verified: false, output: "" };
    }
    if (state.steps >= task.maxActions && action.kind !== "close") {
      return { ok: false, status: "denied", taskId: task.taskId, step: state.steps, action: action.kind, reasonCode: "TASK_ACTION_LIMIT_REACHED", verified: false, output: "" };
    }
    state.steps += 1;
    const step = state.steps;
    const authContext: AuthorizationContext = {
      currentUrl: state.currentUrl,
      approval: options.approval,
      verifyApproval: options.verifyApproval,
      now: this.now(),
    };
    const decision = await authorizeBrowserAction(task, action, authContext);
    const timestamp = this.now().toISOString();

    try {
      const audit = await this.audit.append(eventFor(task, step, action, decision.allowed ? "allowed" : "denied", decision.reason, decision.domain, "", timestamp));
      if (!decision.allowed) {
        return { ok: false, status: "denied", taskId: task.taskId, step, action: action.kind, reasonCode: decision.reason, verified: false, output: "", decision, auditHash: audit.recordHash };
      }
    } catch {
      // Never execute an action when audit integrity or persistence is unavailable.
      return { ok: false, status: "denied", taskId: task.taskId, step, action: action.kind, reasonCode: "AUDIT_UNAVAILABLE_OR_CORRUPT", verified: false, output: "", decision };
    }

    let args: string[];
    try {
      const mapped = await commandFor(action, this.artifactRoot, this.uploadRoot);
      args = mapped.filter((value) => value !== "");
    } catch (error) {
      const code = classifyBrowserFailure(error);
      await this.appendFailure(task, step, action, decision.domain, code);
      return { ok: false, status: "failed", taskId: task.taskId, step, action: action.kind, reasonCode: code, verified: false, output: "", decision };
    }

    let cliResult: CliResult;
    try {
      cliResult = await this.cli.run(args, {
        sessionId: task.sessionId,
        allowedDomains: task.allowedDomains,
        timeoutMs: task.timeoutSeconds * 1000,
      });
      if (cliResult.exitCode !== 0) throw new Error(cliResult.stderr || "AGENT_BROWSER_COMMAND_FAILED");
    } catch (error) {
      const code = classifyBrowserFailure(error);
      await this.appendFailure(task, step, action, decision.domain, code);
      return { ok: false, status: "failed", taskId: task.taskId, step, action: action.kind, reasonCode: code, verified: false, output: "", decision };
    }

    if (action.kind === "close") {
      state.closed = true;
      state.currentUrl = null;
      try {
        const audit = await this.audit.append(eventFor(task, step, action, "executed", "SESSION_CLOSED", null, "", this.now().toISOString()));
        return { ok: true, status: "closed", taskId: task.taskId, step, action: action.kind, reasonCode: "SESSION_CLOSED", verified: true, output: "", decision, auditHash: audit.recordHash };
      } catch {
        return { ok: false, status: "unverified", taskId: task.taskId, step, action: action.kind, reasonCode: "AUDIT_FINALIZATION_FAILED", verified: false, output: "", decision };
      }
    }

    const output = redactSensitiveText(cliResult.stdout, action.kind === "fill" || action.kind === "type" || action.kind === "select" ? [action.value] : []);
    if (task.verifyAfterAction) {
      let currentResult: CliResult;
      try {
        currentResult = await this.cli.run(["get", "url"], {
          sessionId: task.sessionId, allowedDomains: task.allowedDomains, timeoutMs: task.timeoutSeconds * 1000,
        });
        if (currentResult.exitCode !== 0) throw new Error(currentResult.stderr || "URL_CHECK_FAILED");
      } catch (error) {
        const code = classifyBrowserFailure(error);
        await this.appendFailure(task, step, action, decision.domain, "RESULT_UNVERIFIABLE");
        return { ok: false, status: "unverified", taskId: task.taskId, step, action: action.kind, reasonCode: code, verified: false, output, decision };
      }
      const currentUrl = urlFromCli(currentResult);
      if (!isAllowedCurrentUrl(currentUrl, task)) {
        state.currentUrl = null;
        try {
          await this.cli.run(["close"], { sessionId: task.sessionId, allowedDomains: task.allowedDomains, timeoutMs: Math.min(task.timeoutSeconds * 1000, 10_000) });
        } catch { /* best-effort containment; the denial is recorded below */ }
        state.closed = true;
        const audit = await this.audit.append(eventFor(task, step, action, "unverified", "POST_ACTION_DOMAIN_VIOLATION", null, output, this.now().toISOString()));
        return { ok: false, status: "unverified", taskId: task.taskId, step, action: action.kind, reasonCode: "POST_ACTION_DOMAIN_VIOLATION", verified: false, output, decision, auditHash: audit.recordHash };
      }
      state.currentUrl = currentUrl;
    }

    if (!task.verifyAfterAction) {
      const reasonCode = "POST_ACTION_VERIFICATION_DISABLED";
      const audit = await this.audit.append(eventFor(task, step, action, "unverified", reasonCode, decision.domain, output, this.now().toISOString()));
      return { ok: true, status: "unverified", taskId: task.taskId, step, action: action.kind, reasonCode, verified: false, output, decision, auditHash: audit.recordHash };
    }

    try {
      const audit = await this.audit.append(eventFor(task, step, action, "executed", "ACTION_EXECUTED_RESULT_VERIFIED", decision.domain, output, this.now().toISOString()));
      return { ok: true, status: "completed", taskId: task.taskId, step, action: action.kind, reasonCode: "ACTION_EXECUTED_RESULT_VERIFIED", verified: true, output, decision, auditHash: audit.recordHash };
    } catch {
      return { ok: false, status: "unverified", taskId: task.taskId, step, action: action.kind, reasonCode: "AUDIT_FINALIZATION_FAILED", verified: false, output, decision };
    }
  }

  private async appendFailure(task: BrowserTask, step: number, action: BrowserAction, domain: string | null, code: string): Promise<void> {
    try { await this.audit.append(eventFor(task, step, action, "failed", code, domain, "", this.now().toISOString())); } catch { /* fail-closed result is returned even if failure evidence cannot be appended */ }
  }

  getSessionState(sessionId: string): Readonly<SessionState> | null {
    const state = this.sessions.get(sessionId);
    return state ? { ...state } : null;
  }
}
