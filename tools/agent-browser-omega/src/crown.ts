import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { ApprovalGrantSchema, BrowserActionSchema, BrowserTaskSchema, type ApprovalGrant, type BrowserAction, type BrowserTask } from "./contracts.ts";

export type PolicyReason =
  | "ALLOW_READ_ONLY"
  | "ALLOW_NAVIGATION"
  | "ALLOW_WITH_VERIFIED_APPROVAL"
  | "INVALID_TASK"
  | "INVALID_ACTION"
  | "DOMAIN_ALLOWLIST_EMPTY"
  | "URL_NOT_HTTPS"
  | "URL_HAS_CREDENTIALS"
  | "URL_NOT_PUBLIC"
  | "DOMAIN_NOT_ALLOWED"
  | "SESSION_NOT_ON_ALLOWED_DOMAIN"
  | "HUMAN_APPROVAL_REQUIRED"
  | "APPROVAL_INVALID"
  | "SECRET_INPUT_CHANNEL_UNSAFE"
  | "TASK_ACTION_LIMIT_REACHED"
  | "SESSION_CLOSED";

export interface PolicyDecision {
  allowed: boolean;
  reason: PolicyReason;
  risk: "low" | "medium" | "high" | "critical";
  domain: string | null;
  actionDigest: string;
}

export interface AuthorizationContext {
  currentUrl?: string | null;
  approval?: unknown;
  verifyApproval?: (grant: ApprovalGrant) => Promise<boolean> | boolean;
  now?: Date;
}

const APPROVAL_REQUIRED = new Set(["click", "fill", "type", "select", "auth_login", "upload", "download"]);
const READ_ONLY = new Set(["snapshot", "get_url", "screenshot"]);
const SENSITIVE_TEXT = /(?:-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|\b(?:ghp_|gho_|github_pat_|xox[baprs]-|sk_live_|vercel_)[A-Za-z0-9_-]{8,}|\bAKIA[0-9A-Z]{16}\b)/u;

export function fingerprintAction(rawAction: unknown): string {
  const parsed = BrowserActionSchema.safeParse(rawAction);
  if (!parsed.success) throw new Error("INVALID_ACTION_FOR_FINGERPRINT");
  return createHash("sha256").update(JSON.stringify(parsed.data)).digest("hex");
}

export function isPrivateOrReservedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/gu, "");
  if (isIP(host) !== 0) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || host.endsWith(".test") || host.endsWith(".invalid")) return true;
  return false;
}

export function parseSafeHttpsUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    if (!url.hostname || isPrivateOrReservedHost(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

export function domainIsAllowed(hostname: string, task: BrowserTask): boolean {
  const host = hostname.toLowerCase();
  return task.allowedDomains.some((domain) =>
    host === domain || (task.allowSubdomains && host.endsWith("." + domain))
  );
}

function riskFor(action: BrowserAction): PolicyDecision["risk"] {
  if (action.kind === "upload") return "critical";
  if (action.kind === "download" || action.kind === "auth_login" || APPROVAL_REQUIRED.has(action.kind)) return "high";
  if (action.kind === "navigate" || action.kind === "back" || action.kind === "forward" || action.kind === "reload") return "medium";
  return "low";
}

export async function authorizeBrowserAction(
  rawTask: unknown,
  rawAction: unknown,
  context: AuthorizationContext = {},
): Promise<PolicyDecision> {
  const parsedTask = BrowserTaskSchema.safeParse(rawTask);
  const parsedAction = BrowserActionSchema.safeParse(rawAction);
  const actionDigest = parsedAction.success ? fingerprintAction(parsedAction.data) : createHash("sha256").update("invalid-action").digest("hex");
  if (!parsedTask.success) return { allowed: false, reason: "INVALID_TASK", risk: "critical", domain: null, actionDigest };
  if (!parsedAction.success) return { allowed: false, reason: "INVALID_ACTION", risk: "critical", domain: null, actionDigest };

  const task = parsedTask.data;
  const action = parsedAction.data;
  const risk = riskFor(action);
  const now = context.now ?? new Date();

  if (!task.allowedDomains.length) return { allowed: false, reason: "DOMAIN_ALLOWLIST_EMPTY", risk, domain: null, actionDigest };

  let domain: string | null = null;
  if (action.kind === "navigate") {
    let url: URL | null = null;
    try { url = new URL(action.url); } catch { /* invalid URL handled below */ }
    if (!url || url.protocol !== "https:") return { allowed: false, reason: "URL_NOT_HTTPS", risk, domain: url?.hostname ?? null, actionDigest };
    if (url.username || url.password) return { allowed: false, reason: "URL_HAS_CREDENTIALS", risk, domain: url.hostname, actionDigest };
    const safeUrl = parseSafeHttpsUrl(action.url);
    if (!safeUrl) return { allowed: false, reason: "URL_NOT_PUBLIC", risk, domain: url.hostname, actionDigest };
    domain = safeUrl.hostname.toLowerCase();
    if (!domainIsAllowed(domain, task)) return { allowed: false, reason: "DOMAIN_NOT_ALLOWED", risk, domain, actionDigest };
  } else if (action.kind !== "close") {
    if (!context.currentUrl) return { allowed: false, reason: "SESSION_NOT_ON_ALLOWED_DOMAIN", risk, domain: null, actionDigest };
    const current = parseSafeHttpsUrl(context.currentUrl);
    if (!current || !domainIsAllowed(current.hostname, task)) {
      return { allowed: false, reason: "SESSION_NOT_ON_ALLOWED_DOMAIN", risk, domain: current?.hostname ?? null, actionDigest };
    }
    domain = current.hostname.toLowerCase();
  }

  if ((action.kind === "fill" || action.kind === "type" || action.kind === "select") &&
      (action.sensitivity !== "public" || SENSITIVE_TEXT.test(action.value))) {
    return { allowed: false, reason: "SECRET_INPUT_CHANNEL_UNSAFE", risk, domain, actionDigest };
  }

  if (APPROVAL_REQUIRED.has(action.kind)) {
    const grant = ApprovalGrantSchema.safeParse(context.approval);
    if (!grant.success) return { allowed: false, reason: "HUMAN_APPROVAL_REQUIRED", risk, domain, actionDigest };
    const approval = grant.data;
    if (approval.taskId !== task.taskId || approval.actionDigest !== actionDigest ||
        Date.parse(approval.expiresAt) <= now.getTime() || !context.verifyApproval) {
      return { allowed: false, reason: "APPROVAL_INVALID", risk, domain, actionDigest };
    }
    let verified = false;
    try { verified = await context.verifyApproval(approval); } catch { verified = false; }
    if (!verified) return { allowed: false, reason: "APPROVAL_INVALID", risk, domain, actionDigest };
    return { allowed: true, reason: "ALLOW_WITH_VERIFIED_APPROVAL", risk, domain, actionDigest };
  }

  if (action.kind === "navigate") return { allowed: true, reason: "ALLOW_NAVIGATION", risk, domain, actionDigest };
  return { allowed: true, reason: "ALLOW_READ_ONLY", risk, domain, actionDigest };
}

export function classifyBrowserFailure(value: unknown): string {
  const message = value instanceof Error ? value.message : String(value ?? "");
  if (/ARTIFACT_PATH|ARTIFACT_ROOT|ARTIFACT_TARGET|UPLOAD_PATH|UPLOAD_SOURCE/iu.test(message)) return "ARTIFACT_PATH_REJECTED";
  if (/stale ref|no longer loaded|ref not found|element not found/iu.test(message)) return "ELEMENT_STALE";
  if (/ENOENT|not found|not installed|unknown command/iu.test(message)) return "CLI_UNAVAILABLE";
  if (/not visible|not interactable|disabled element|not enabled/iu.test(message)) return "ELEMENT_NOT_INTERACTIVE";
  if (/session expired|session closed|daemon.*closed|target closed/iu.test(message)) return "SESSION_EXPIRED";
  if (/unauthorized|forbidden|permission denied|\b401\b|\b403\b/iu.test(message)) return "PERMISSION_DENIED";
  if (/timeout|timed out|navigation.*incomplete|net::ERR_/iu.test(message)) return "NAVIGATION_INCOMPLETE";
  if (/ECONN|connection refused|network.*failed|DNS/iu.test(message)) return "CONNECTIVITY_FAILURE";
  if (/approval/iu.test(message)) return "APPROVAL_INVALID";
  return "RESULT_UNVERIFIABLE";
}

export function isReadOnlyAction(action: BrowserAction): boolean {
  return READ_ONLY.has(action.kind);
}

function redactPrivateKeyBlocks(value: string): string {
  const beginMarker = "-----BEGIN ";
  let cursor = 0;
  let output = "";
  while (cursor < value.length) {
    const begin = value.indexOf(beginMarker, cursor);
    if (begin < 0) return output + value.slice(cursor);
    const labelStart = begin + beginMarker.length;
    const labelEnd = value.indexOf("-----", labelStart);
    if (labelEnd < 0) return output + value.slice(cursor);
    const label = value.slice(labelStart, labelEnd);
    if (!/^[A-Z0-9 ]*PRIVATE KEY$/u.test(label)) {
      output += value.slice(cursor, labelEnd + 5);
      cursor = labelEnd + 5;
      continue;
    }
    const endMarker = `-----END ${label}-----`;
    const end = value.indexOf(endMarker, labelEnd + 5);
    output += value.slice(cursor, begin) + "[REDACTED_PRIVATE_KEY]";
    if (end < 0) return output;
    cursor = end + endMarker.length;
  }
  return output;
}

export function redactSensitiveText(value: string, exactSensitiveValues: string[] = []): string {
  let output = value;
  for (const sensitive of exactSensitiveValues) {
    if (sensitive.length > 0) output = output.split(sensitive).join("[REDACTED_INPUT]");
  }
  const withoutTokenValues = output
    .replace(/(Bearer\s+)[A-Za-z0-9._~+\/-]{12,}/giu, "$1[REDACTED]")
    .replace(/\b(?:ghp_|gho_|github_pat_|xox[baprs]-|sk_live_|vercel_)[A-Za-z0-9_-]{8,}\b/gu, "[REDACTED_TOKEN]");
  return redactPrivateKeyBlocks(withoutTokenValues);
}
