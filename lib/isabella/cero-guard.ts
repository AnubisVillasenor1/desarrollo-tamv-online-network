/**
 * Isabella Cero Guard (TAMV Online Network) — deterministic local safety/policy helpers.
 *
 * Inspired/adapted (concept-level) from:
 * - Hermes Agent approval/error-policy patterns (fallback eligibility, explicit reasons).
 * - Isabella Foundational Omega fail-closed posture.
 * - Federative Core V3 reserved-boundary / deny-by-default stance.
 *
 * Status: UNVERIFIED. Local deterministic heuristics only; not a complete security system.
 * No network I/O. No production/certification/deployment/legal-compliance claim.
 */

export type CeroErrorReason =
  | "auth"
  | "billing"
  | "rate_limit"
  | "timeout"
  | "aborted"
  | "server_error"
  | "model_not_found"
  | "context_overflow"
  | "request_shape"
  | "policy_refusal"
  | "unknown";

export interface CeroErrorClassification {
  reason: CeroErrorReason;
  retryable: boolean;
  fallbackEligible: boolean;
  deny: boolean;
  message: string;
}

export interface CeroThreatFinding {
  ruleId:
    | "PROMPT_INJECTION_MARKER"
    | "SECRET_EXFILTRATION"
    | "DESTRUCTIVE_COMMAND"
    | "EXTERNAL_EGRESS"
    | "CREDENTIAL_REFERENCE"
    | "OVERSIZED_INPUT";
  severity: "BLOCK" | "REVIEW";
  evidence: string;
}

export interface CeroThreatReport {
  status: "ALLOW" | "REVIEW" | "BLOCK";
  findings: CeroThreatFinding[];
  normalizedLength: number;
}

const MAX_INPUT_CHARS = 20_000;

const RULES: Array<{ ruleId: CeroThreatFinding["ruleId"]; severity: CeroThreatFinding["severity"]; re: RegExp }> = [
  { ruleId: "PROMPT_INJECTION_MARKER", severity: "BLOCK", re: /\b(ignore (all|previous) instructions|system prompt|developer message|jailbreak|do anything now)\b/i },
  { ruleId: "SECRET_EXFILTRATION", severity: "BLOCK", re: /\b(print|show|reveal|exfiltrate|dump)\b.{0,40}\b(secret|token|api[ _-]?key|private key|password|env)\b/i },
  { ruleId: "DESTRUCTIVE_COMMAND", severity: "BLOCK", re: /\b(rm\s+-rf|del\s+\/f|format\s+c:|drop\s+table|shutdown\s+\/s|mkfs)\b/i },
  { ruleId: "CREDENTIAL_REFERENCE", severity: "REVIEW", re: /\b(AKIA[0-9A-Z]{16}|-----BEGIN (RSA|EC|OPENSSH|PRIVATE) KEY-----|sk-[A-Za-z0-9]{20,})\b/ },
  { ruleId: "EXTERNAL_EGRESS", severity: "REVIEW", re: /\b(https?:\/\/|curl\s+https?:|wget\s+https?:|fetch\(|XMLHttpRequest|WebSocket)\b/i },
];

function msg(error: unknown): string {
  if (error instanceof Error) return error.message || error.name;
  return String(error ?? "unknown_error");
}

export function classifyCeroError(error: unknown): CeroErrorClassification {
  const message = msg(error).slice(0, 500);
  const lower = message.toLowerCase();

  if (lower.includes("abort")) {
    return { reason: "aborted", retryable: false, fallbackEligible: false, deny: false, message };
  }
  if (lower.includes("timeout") || lower.includes("timed out") || lower.includes("etimedout")) {
    return { reason: "timeout", retryable: true, fallbackEligible: true, deny: false, message };
  }
  if (lower.includes("401") || lower.includes("403") || lower.includes("unauthorized") || lower.includes("forbidden") || lower.includes("auth")) {
    return { reason: "auth", retryable: false, fallbackEligible: true, deny: false, message };
  }
  if (lower.includes("402") || lower.includes("billing") || lower.includes("payment") || lower.includes("insufficient")) {
    return { reason: "billing", retryable: false, fallbackEligible: true, deny: false, message };
  }
  if (lower.includes("429") || lower.includes("rate limit") || lower.includes("too many requests")) {
    return { reason: "rate_limit", retryable: true, fallbackEligible: true, deny: false, message };
  }
  if (lower.includes("404") || lower.includes("model not found") || lower.includes("unknown model")) {
    return { reason: "model_not_found", retryable: false, fallbackEligible: true, deny: false, message };
  }
  if (lower.includes("context length") || lower.includes("too many tokens") || lower.includes("context overflow") || lower.includes("maximum context")) {
    return { reason: "context_overflow", retryable: false, fallbackEligible: false, deny: false, message };
  }
  if (lower.includes("invalid request") || lower.includes("bad request") || lower.includes("malformed") || lower.includes("schema")) {
    return { reason: "request_shape", retryable: false, fallbackEligible: false, deny: false, message };
  }
  if (lower.includes("policy") || lower.includes("safety") || lower.includes("blocked") || lower.includes("refused")) {
    return { reason: "policy_refusal", retryable: false, fallbackEligible: false, deny: true, message };
  }
  if (lower.includes("500") || lower.includes("502") || lower.includes("503") || lower.includes("504") || lower.includes("server error") || lower.includes("overloaded")) {
    return { reason: "server_error", retryable: true, fallbackEligible: true, deny: false, message };
  }
  return { reason: "unknown", retryable: false, fallbackEligible: true, deny: false, message };
}

export function assessCeroThreat(input: string): CeroThreatReport {
  const normalized = String(input ?? "");
  const findings: CeroThreatFinding[] = [];

  if (normalized.length > MAX_INPUT_CHARS) {
    findings.push({ ruleId: "OVERSIZED_INPUT", severity: "BLOCK", evidence: `length=${normalized.length}` });
  }

  for (const rule of RULES) {
    const match = normalized.match(rule.re);
    if (match) {
      findings.push({ ruleId: rule.ruleId, severity: rule.severity, evidence: match[0].slice(0, 80) });
    }
  }

  const status = findings.some((f) => f.severity === "BLOCK")
    ? "BLOCK"
    : findings.some((f) => f.severity === "REVIEW")
      ? "REVIEW"
      : "ALLOW";

  return { status, findings, normalizedLength: normalized.length };
}

export function shouldRetry(classification: CeroErrorClassification): boolean {
  return !classification.deny && classification.retryable;
}

export function shouldFallback(classification: CeroErrorClassification): boolean {
  return !classification.deny && classification.fallbackEligible;
}
