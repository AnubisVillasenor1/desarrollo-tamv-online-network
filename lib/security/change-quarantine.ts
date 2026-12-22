import fs from "node:fs";

export type Severity = "high" | "medium" | "low";
export type Verdict = "allow" | "review" | "quarantine";

export interface QuarantinePolicy {
  schemaVersion: string;
  name: string;
  mode: "fail-closed-review";
  allowedAuthorIdentities: string[];
  allowedBotIdentities: string[];
  knownAgentIdentitiesRequireOwnerReview: string[];
  sensitivePaths: string[];
  riskyPatterns: Array<{ id: string; severity: Severity; regex: string }>;
  quarantineRules: {
    unknownAuthor: Verdict;
    knownAgentAuthor: Verdict;
    sensitivePathChange: Verdict;
    riskyPatternHigh: Verdict;
    riskyPatternMedium: Verdict;
  };
}

export interface CommitMeta {
  sha?: string;
  author?: string; // "Name <email>"
  committer?: string;
  subject?: string;
}

export interface Finding {
  kind: "author" | "sensitive_path" | "risky_pattern";
  verdict: Verdict;
  severity: Severity;
  message: string;
  evidence?: string;
}

export interface EvaluationResult {
  verdict: Verdict;
  findings: Finding[];
  summary: { allow: number; review: number; quarantine: number; high: number; medium: number; low: number };
}

const VERDICT_RANK: Record<Verdict, number> = { allow: 0, review: 1, quarantine: 2 };

export function loadPolicy(file: string): QuarantinePolicy {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as QuarantinePolicy;
  if (raw.mode !== "fail-closed-review") throw new Error("UNSUPPORTED_POLICY_MODE");
  if (!Array.isArray(raw.allowedAuthorIdentities)) throw new Error("INVALID_POLICY");
  return raw;
}

export function normalizeIdentity(value: string | undefined | null): string {
  return (value ?? "").trim();
}

function maxVerdict(a: Verdict, b: Verdict): Verdict {
  return VERDICT_RANK[b] > VERDICT_RANK[a] ? b : a;
}

export function evaluateChange(input: {
  policy: QuarantinePolicy;
  commit?: CommitMeta;
  changedFiles?: string[];
  diffText?: string;
}): EvaluationResult {
  const findings: Finding[] = [];
  const { policy } = input;
  const author = normalizeIdentity(input.commit?.author);

  if (author) {
    const allowed = new Set([...policy.allowedAuthorIdentities, ...policy.allowedBotIdentities].map(normalizeIdentity));
    const agent = new Set(policy.knownAgentIdentitiesRequireOwnerReview.map(normalizeIdentity));
    if (agent.has(author)) {
      findings.push({
        kind: "author",
        verdict: policy.quarantineRules.knownAgentAuthor,
        severity: "medium",
        message: "Autor de agente/IA conocido: requiere revisión explícita del dueño antes de confiar.",
        evidence: author,
      });
    } else if (!allowed.has(author)) {
      findings.push({
        kind: "author",
        verdict: policy.quarantineRules.unknownAuthor,
        severity: "high",
        message: "Autor no reconocido: cuarentena obligatoria.",
        evidence: author,
      });
    }
  }

  for (const file of input.changedFiles ?? []) {
    const hit = policy.sensitivePaths.find((p) => file === p || file.startsWith(p) || file.includes(p));
    if (hit) {
      findings.push({
        kind: "sensitive_path",
        verdict: policy.quarantineRules.sensitivePathChange,
        severity: "medium",
        message: "Cambio toca ruta sensible; requiere revisión.",
        evidence: file,
      });
    }
  }

  const diff = input.diffText ?? "";
  for (const rule of policy.riskyPatterns) {
    const re = new RegExp(rule.regex, "m");
    const m = re.exec(diff);
    if (m) {
      findings.push({
        kind: "risky_pattern",
        verdict: rule.severity === "high" ? policy.quarantineRules.riskyPatternHigh : policy.quarantineRules.riskyPatternMedium,
        severity: rule.severity,
        message: `Patrón riesgoso detectado: ${rule.id}`,
        evidence: m[0].slice(0, 160),
      });
    }
  }

  let verdict: Verdict = "allow";
  for (const f of findings) verdict = maxVerdict(verdict, f.verdict);
  const summary = {
    allow: findings.filter((f) => f.verdict === "allow").length,
    review: findings.filter((f) => f.verdict === "review").length,
    quarantine: findings.filter((f) => f.verdict === "quarantine").length,
    high: findings.filter((f) => f.severity === "high").length,
    medium: findings.filter((f) => f.severity === "medium").length,
    low: findings.filter((f) => f.severity === "low").length,
  };
  return { verdict, findings, summary };
}

export function formatResult(result: EvaluationResult, meta?: CommitMeta): string {
  const head = meta?.sha ? `${meta.sha.slice(0, 12)} ${meta.subject ?? ""}`.trim() : "change";
  const lines = [`[quarantine] verdict=${result.verdict} change=${head}`];
  for (const f of result.findings) {
    lines.push(` - [${f.verdict}/${f.severity}] ${f.kind}: ${f.message}${f.evidence ? ` :: ${f.evidence}` : ""}`);
  }
  if (findingsNone(result)) lines.push(" - no findings");
  return lines.join("\n");
}

function findingsNone(result: EvaluationResult): boolean {
  return result.findings.length === 0;
}
