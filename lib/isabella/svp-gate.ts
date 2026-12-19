import { createHash } from "node:crypto";

import { auditCodeWithAST, auditText, summarizeViolations } from "./static-audit.ts";
import type { AuditFinding, Severity, StaticAuditReport } from "./static-audit.ts";
import { canonicalJson } from "./governance.ts";
import { isHex64, merkleRootHex, sha256Hex } from "./aibom-generator.ts";
import { stripWatermarks } from "./document-watermark.ts";

/**
 * ISABELLA SVP pre-emission gate (spec: ISABELLA-SVP-v2 / ALLOW equation).
 *
 * This module evaluates a proposed scratchpad in isolation and returns either
 * RELEASED or BLOCKED_TIME_UP. It never executes the proposed output, never
 * persists it, and never sends an external notification: TIME UP is recorded
 * as a local review event so the caller can route it through the real
 * operations channel.
 *
 * Optional `candidateCode` in a look-ahead step is inspected with
 * `tamv-static-audit` (TypeScript AST, no execution). A REJECT verdict turns
 * EVIDENCE to 0 and blocks the whole scratchpad. The audit is static: it does
 * not prove runtime safety, only that the listed rules did not match.
 *
 * The trace hash is deterministic and contains no wall-clock timestamp, so
 * replaying the same scratchpad produces the same hash.
 */

export type BinaryBit = 0 | 1;
export type FederationId = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7";
export type LookaheadActionType = "DETERMINISTIC_TOOL_CALL" | "SYNTHESIS" | "FEDERATION_ROUTING";

export interface LookaheadStep {
  readonly stepId: number;
  readonly actionType: LookaheadActionType;
  readonly targetResource: string;
  readonly requiresEvidence: boolean;
  readonly evidenceHash?: string;
  /** Optional code candidate; audited statically before release, never executed. */
  readonly candidateCode?: string;
  /** Optional human-readable explanation recorded as-is in the audit trail. */
  readonly xaiExplanation?: string;
}

export interface ScratchpadPayload {
  readonly module: "ISABELLA-SVP-v2";
  readonly federationScope: FederationId;
  readonly intentSummary: string;
  readonly lookaheadSteps: readonly LookaheadStep[];
  readonly proposedOutput: string;
  /** Must be false: the gate never authorizes blocking, freezing or retaining user assets. */
  readonly economicAssetTouch: boolean;
}

export interface ConstitutionalFactors {
  readonly IDENTITY: BinaryBit;
  readonly AUTHORITY: BinaryBit;
  readonly POLICY: BinaryBit;
  readonly EVIDENCE: BinaryBit;
  readonly SAFETY: BinaryBit;
}

export interface TimeUpRecord {
  readonly protocol: "TIME_UP_FAIL_CLOSED";
  readonly channel: "LOCAL_REVIEW_ONLY";
  readonly externalNotificationSent: false;
  readonly alertTarget: "tamvonlinenetwork@outlook.es";
  readonly federation: FederationId;
  readonly traceHash: string;
  readonly violationReason: string;
}

export interface GateAuditResult {
  readonly allowed: boolean;
  readonly allowProduct: BinaryBit;
  readonly factors: ConstitutionalFactors;
  readonly timeUpTriggered: boolean;
  readonly traceHash: string;
  readonly reason: string;
  readonly timeUp: TimeUpRecord | null;
  readonly staticAudits: readonly StaticAuditReport[];
  readonly executionPerformed: false;
  readonly persistencePerformed: false;
  readonly externalNotificationSent: false;
}

export interface GateEvaluation {
  readonly status: "RELEASED" | "BLOCKED_TIME_UP";
  readonly output?: string;
  readonly audit: GateAuditResult;
}

export interface GateContext {
  readonly identityVerified: boolean;
  readonly authorityVerified: boolean;
}

const SHA256_PATTERN = /^[a-f0-9]{64}$/i;
const MODULE_ID = "ISABELLA-SVP-v2";

function factor(ok: boolean): BinaryBit {
  return ok ? 1 : 0;
}

function isValidEvidence(step: LookaheadStep): boolean {
  if (!step.requiresEvidence) return true;
  return typeof step.evidenceHash === "string" && SHA256_PATTERN.test(step.evidenceHash);
}

function auditCandidates(payload: ScratchpadPayload): StaticAuditReport[] {
  if (!Array.isArray(payload?.lookaheadSteps)) return [];
  const reports: StaticAuditReport[] = [];
  for (const step of payload.lookaheadSteps) {
    if (typeof step?.candidateCode !== "string" || step.candidateCode.length === 0) continue;
    reports.push(auditCodeWithAST(step.candidateCode, `step-${step.stepId}.ts`));
  }
  return reports;
}

function validatePayload(payload: ScratchpadPayload, staticAudits: readonly StaticAuditReport[]): string[] {
  const issues: string[] = [];
  if (!payload || typeof payload !== "object") {
    return ["payload: se requiere un objeto Scratchpad"];
  }
  if (payload.module !== MODULE_ID) issues.push("module: debe ser ISABELLA-SVP-v2");
  if (!/^F[1-7]$/.test(payload.federationScope ?? "")) issues.push("federationScope: debe ser F1..F7");
  if (!Array.isArray(payload.lookaheadSteps) || payload.lookaheadSteps.length === 0) {
    issues.push("lookaheadSteps: se requiere al menos un paso");
  } else {
    const ids = new Set<number>();
    for (const step of payload.lookaheadSteps) {
      if (!Number.isInteger(step.stepId) || step.stepId < 1) issues.push("lookaheadSteps: stepId debe ser entero positivo");
      if (ids.has(step.stepId)) issues.push(`lookaheadSteps: stepId duplicado ${step.stepId}`);
      ids.add(step.stepId);
      if (!step.targetResource || typeof step.targetResource !== "string") {
        issues.push(`lookaheadSteps[${step.stepId}]: targetResource requerido`);
      }
      if (!isValidEvidence(step)) {
        issues.push(`lookaheadSteps[${step.stepId}]: evidenceHash SHA-256 requerido`);
      }
    }
  }
  for (const report of staticAudits) {
    if (report.verdict === "REJECT") {
      issues.push(`tamv-static-audit: ${report.fileName} rechazó el código (${summarizeViolations(report)})`);
    }
  }
  if (typeof payload.proposedOutput !== "string" || payload.proposedOutput.trim().length === 0) {
    issues.push("proposedOutput: no puede estar vacío");
  }
  if (payload.economicAssetTouch !== false) {
    issues.push("economicAssetTouch: debe ser false (inmunidad económica)");
  }
  return issues;
}

export function computeScratchpadTraceHash(payload: ScratchpadPayload): string {
  return createHash("sha256").update(canonicalJson(payload), "utf8").digest("hex");
}

export function evaluateScratchpad(payload: ScratchpadPayload, context: GateContext): GateEvaluation {
  const staticAudits = auditCandidates(payload);
  const issues = validatePayload(payload, staticAudits);
  const IDENTITY: BinaryBit = factor(context?.identityVerified === true);
  const AUTHORITY: BinaryBit = factor(context?.authorityVerified === true);
  const POLICY: BinaryBit = factor(payload?.economicAssetTouch === false && !issues.some((issue) => issue.startsWith("economicAssetTouch")));
  const EVIDENCE: BinaryBit = factor(
    Array.isArray(payload?.lookaheadSteps) &&
      payload.lookaheadSteps.every(isValidEvidence) &&
      staticAudits.every((report) => report.verdict === "PASS") &&
      !issues.some((issue) => issue.includes("evidenceHash") || issue.startsWith("tamv-static-audit")),
  );
  const SAFETY: BinaryBit = factor(
    issues.length === 0 &&
      Array.isArray(payload?.lookaheadSteps) &&
      payload.lookaheadSteps.length > 0 &&
      typeof payload.proposedOutput === "string" &&
      payload.proposedOutput.trim().length > 0,
  );

  const factors: ConstitutionalFactors = { IDENTITY, AUTHORITY, POLICY, EVIDENCE, SAFETY };
  const allowProduct = (IDENTITY * AUTHORITY * POLICY * EVIDENCE * SAFETY) as BinaryBit;
  const allowed = allowProduct === 1;
  const traceHash = payload && typeof payload === "object" ? computeScratchpadTraceHash(payload) : "0".repeat(64);

  if (!allowed) {
    const failed = Object.entries(factors)
      .filter(([, value]) => value === 0)
      .map(([key]) => key);
    const reason = issues.length > 0
      ? `Fallo en compuerta constitucional. Factores en 0: [${failed.join(", ")}]. ${issues.join("; ")}`
      : `Fallo en compuerta constitucional. Factores en 0: [${failed.join(", ")}]`;
    const timeUp: TimeUpRecord = {
      protocol: "TIME_UP_FAIL_CLOSED",
      channel: "LOCAL_REVIEW_ONLY",
      externalNotificationSent: false,
      alertTarget: "tamvonlinenetwork@outlook.es",
      federation: payload?.federationScope ?? "F1",
      traceHash,
      violationReason: reason,
    };
    return {
      status: "BLOCKED_TIME_UP",
      audit: {
        allowed: false,
        allowProduct: 0,
        factors,
        timeUpTriggered: true,
        traceHash,
        reason,
        timeUp,
        staticAudits,
        executionPerformed: false,
        persistencePerformed: false,
        externalNotificationSent: false,
      },
    };
  }

  return {
    status: "RELEASED",
    output: payload.proposedOutput,
    audit: {
      allowed: true,
      allowProduct: 1,
      factors,
      timeUpTriggered: false,
      traceHash,
      reason: "Validación constitucional completa. El paso queda autorizado para revisión humana; esta función no ejecuta ni persiste la salida.",
      timeUp: null,
      staticAudits,
      executionPerformed: false,
      persistencePerformed: false,
      externalNotificationSent: false,
    },
  };
}

/*
 * Artifact-bundle SVP gate (formerly proposed as a replacement for this
 * module). It coexists with the scratchpad pre-emission gate above: the
 * existing APIs keep their contract and this entry validates firmware/model
 * artifact bundles without executing them.
 */

export interface ArtifactFile {
  readonly path: string;
  readonly sizeBytes: number;
  readonly declaredSha256: string;
  readonly content: Uint8Array;
}

export interface ArtifactBundle {
  readonly modelName: string;
  readonly modelVersion: string;
  readonly weightsPath: string;
  readonly declaredWeightsSha256: string;
  readonly files: readonly ArtifactFile[];
}

export interface SvpPolicy {
  readonly maxFiles: number;
  readonly maxFileBytes: number;
  readonly maxTotalBytes: number;
  readonly allowedExtensions: ReadonlySet<string>;
  readonly textExtensions: ReadonlySet<string>;
}

export interface SvpFinding {
  readonly code: string;
  readonly severity: Severity;
  readonly path: string | null;
  readonly detail: string;
}

export interface SvpVerdict {
  readonly passed: boolean;
  readonly bundleDigestSha256: string | null;
  readonly findings: readonly SvpFinding[];
  readonly auditFindings: readonly AuditFinding[];
}

export const DEFAULT_SVP_POLICY: SvpPolicy = {
  maxFiles: 256,
  maxFileBytes: 4 * 1024 * 1024 * 1024,
  maxTotalBytes: 16 * 1024 * 1024 * 1024,
  allowedExtensions: new Set([".safetensors", ".onnx", ".json", ".txt", ".md", ".npy", ".gguf", ".yaml", ".yml"]),
  textExtensions: new Set([".json", ".txt", ".md", ".yaml", ".yml"]),
};

function extOf(path: string): string {
  const base = path.split("/").pop() ?? "";
  const i = base.lastIndexOf(".");
  return i <= 0 ? "" : base.slice(i).toLowerCase();
}

function badPath(path: string): string | null {
  if (path.length === 0 || path.length > 512) return "longitud de ruta inválida";
  if (path.includes("\0")) return "byte nulo en ruta";
  if (path.includes("\\")) return "separador de ruta no permitido";
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path)) return "ruta absoluta";
  if (path.split("/").some((s) => s === ".." || s === "." || s === "")) return "segmento de ruta peligroso";
  return null;
}

function nativeBinaryKind(b: Uint8Array): string | null {
  if (b.length >= 4 && b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) return "ELF";
  if (b.length >= 2 && b[0] === 0x4d && b[1] === 0x5a) return "PE/MZ";
  if (b.length >= 4) {
    const m = ((b[0] as number) << 24) | ((b[1] as number) << 16) | ((b[2] as number) << 8) | (b[3] as number);
    if (m === 0xfeedface || m === 0xfeedfacf || m === 0xcefaedfe || m === 0xcffaedfe || m === 0xcafebabe) return "Mach-O/Java";
  }
  return null;
}

function looksLikePickle(b: Uint8Array): boolean {
  return b.length >= 2 && b[0] === 0x80 && (b[1] as number) >= 2 && (b[1] as number) <= 5;
}

function validateSafetensors(b: Uint8Array): string | null {
  if (b.length < 8) return "archivo demasiado corto";
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const headerLen = view.getBigUint64(0, true);
  if (headerLen <= 0n || headerLen > 104_857_600n) return "longitud de cabecera fuera de rango";
  if (8n + headerLen > BigInt(b.length)) return "cabecera excede el tamaño del archivo";
  try {
    const header = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(b.subarray(8, 8 + Number(headerLen)))) as unknown;
    if (typeof header !== "object" || header === null || Array.isArray(header)) return "cabecera no es objeto JSON";
    return null;
  } catch {
    return "cabecera JSON inválida";
  }
}

function validateNpy(b: Uint8Array): string | null {
  if (b.length < 12 || b[0] !== 0x93 || String.fromCharCode(...b.subarray(1, 6)) !== "NUMPY") return "magic NUMPY ausente";
  const major = b[6] as number;
  let headerLen: number;
  let start: number;
  if (major === 1) { headerLen = (b[8] as number) | ((b[9] as number) << 8); start = 10; }
  else if (major === 2 || major === 3) {
    if (b.length < 14) return "cabecera truncada";
    headerLen = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(8, true); start = 12;
  } else return `versión npy no soportada: ${major}`;
  if (headerLen > 65536 || start + headerLen > b.length) return "longitud de cabecera inválida";
  const header = new TextDecoder("latin1").decode(b.subarray(start, start + headerLen));
  if (/'descr'\s*:\s*'[|<>=]?O\d*'/.test(header)) return "array de objetos (pickle embebido)";
  return null;
}

export function evaluateSvpGate(bundle: ArtifactBundle, policy: SvpPolicy = DEFAULT_SVP_POLICY): SvpVerdict {
  const findings: SvpFinding[] = [];
  const auditFindings: AuditFinding[] = [];
  const add = (code: string, severity: Severity, path: string | null, detail: string): void => {
    findings.push({ code, severity, path, detail });
  };

  if (!isHex64(bundle.declaredWeightsSha256)) add("SVP_WEIGHTS_DECLARED_INVALID", "critical", bundle.weightsPath, "hash de pesos declarado inválido");
  if (bundle.files.length === 0) add("SVP_EMPTY_BUNDLE", "critical", null, "bundle sin archivos");
  if (bundle.files.length > policy.maxFiles) add("SVP_TOO_MANY_FILES", "high", null, `${bundle.files.length} > ${policy.maxFiles}`);

  const seen = new Set<string>();
  let total = 0;
  const leaves: string[] = [];
  let weightsVerified = false;

  for (const f of bundle.files) {
    const pe = badPath(f.path);
    if (pe) { add("SVP_PATH_REJECTED", "critical", f.path, pe); continue; }
    const key = f.path.toLowerCase();
    if (seen.has(key)) add("SVP_DUPLICATE_PATH", "high", f.path, "ruta duplicada");
    seen.add(key);

    const ext = extOf(f.path);
    if (!policy.allowedExtensions.has(ext)) add("SVP_EXTENSION_NOT_ALLOWED", "critical", f.path, `extensión "${ext}" no permitida`);

    if (f.content.byteLength !== f.sizeBytes) add("SVP_SIZE_MISMATCH", "high", f.path, `declarado ${f.sizeBytes}, real ${f.content.byteLength}`);
    if (f.content.byteLength > policy.maxFileBytes) add("SVP_FILE_TOO_LARGE", "high", f.path, `${f.content.byteLength} bytes`);
    total += f.content.byteLength;

    const actual = sha256Hex(f.content);
    if (!isHex64(f.declaredSha256) || actual !== f.declaredSha256) add("SVP_HASH_MISMATCH", "critical", f.path, "SHA-256 real distinto del declarado");
    leaves.push(sha256Hex(`${f.path}:${actual}`));

    const structured = ext === ".safetensors";
    if (!structured) {
      const native = nativeBinaryKind(f.content);
      if (native) add("SVP_NATIVE_BINARY", "critical", f.path, `binario ejecutable detectado: ${native}`);
      if (looksLikePickle(f.content)) add("SVP_PICKLE_DETECTED", "critical", f.path, "serialización pickle: ejecución arbitraria posible");
    }
    if (structured) {
      const err = validateSafetensors(f.content);
      if (err) add("SVP_SAFETENSORS_INVALID", "high", f.path, err);
    }
    if (ext === ".npy") {
      const err = validateNpy(f.content);
      if (err) add("SVP_NPY_INVALID", "critical", f.path, err);
    }
    if (ext === ".gguf" && !(f.content.length >= 4 && f.content[0] === 0x47 && f.content[1] === 0x47 && f.content[2] === 0x55 && f.content[3] === 0x46)) {
      add("SVP_GGUF_MAGIC_INVALID", "high", f.path, "falta el magic GGUF");
    }
    if (ext === ".onnx" && f.content.length === 0) add("SVP_ONNX_EMPTY", "high", f.path, "archivo vacío");

    if (policy.textExtensions.has(ext)) {
      const text = new TextDecoder("utf-8", { fatal: false }).decode(f.content);
      const report = auditText(stripWatermarks(text));
      for (const a of report.findings) auditFindings.push({ ...a, excerpt: `${f.path}: ${a.excerpt}` });
      if (!report.passed) add("SVP_STATIC_AUDIT_FAILED", "high", f.path, "auditoría estática con hallazgos bloqueantes");
    }

    if (f.path === bundle.weightsPath) {
      weightsVerified = actual === bundle.declaredWeightsSha256;
      if (!weightsVerified) add("SVP_WEIGHTS_HASH_MISMATCH", "critical", f.path, "los pesos no coinciden con el hash declarado");
    }
  }

  if (total > policy.maxTotalBytes) add("SVP_TOTAL_TOO_LARGE", "high", null, `${total} bytes`);
  if (!bundle.files.some((f) => f.path === bundle.weightsPath)) add("SVP_WEIGHTS_FILE_MISSING", "critical", bundle.weightsPath, "archivo de pesos ausente");

  const blocking = findings.some((f) => f.severity === "high" || f.severity === "critical");
  const passed = !blocking && weightsVerified;
  return {
    passed,
    bundleDigestSha256: passed ? merkleRootHex([...leaves].sort()) : null,
    findings,
    auditFindings,
  };
}

export function evaluateSvpGateFailClosed(bundle: ArtifactBundle, policy: SvpPolicy = DEFAULT_SVP_POLICY): SvpVerdict {
  try {
    return evaluateSvpGate(bundle, policy);
  } catch (e) {
    return {
      passed: false,
      bundleDigestSha256: null,
      findings: [{ code: "SVP_INTERNAL_ERROR", severity: "critical", path: null, detail: e instanceof Error ? e.message : "error desconocido" }],
      auditFindings: [],
    };
  }
}
