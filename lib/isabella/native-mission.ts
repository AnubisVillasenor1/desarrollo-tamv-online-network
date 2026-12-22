/**
 * Native Isabella mission harness (TAMV).
 *
 * Composes existing local primitives into one auditable, replay-safe mission
 * record: federation reason-of-state + HyperCore preflight + optional LATIDO-G
 * health signal. It does NOT execute external side effects and does NOT claim
 * Vercel Workflow/Queue durability; the record is designed to be persisted by
 * existing evidence/ledger stores (BookPI/evidence graph/MSR) when callers do so.
 */
import { assessOperation, federationMap, type OperationAssessment, type OperationRequest } from "./federation.ts";
import { runIsabellaHypercorePreflight } from "./hypercore-bridge.ts";
import { latidoHealth, type LatidoResult } from "./latido.ts";
import { canonicalJson, sha256Hex } from "./mnemos.ts";

export type MissionStepName = "federation_assessment" | "hypercore_preflight" | "latido_signal";
export type MissionReplay = "safe" | "never";
export type MissionStepStatus = "ok" | "skipped" | "error";

export interface MissionStepRecord {
  name: MissionStepName;
  replay: MissionReplay;
  status: MissionStepStatus;
  startedAt: string;
  finishedAt: string;
  digest: string;
  detail: string;
}

export interface NativeMissionRequest {
  missionId?: string;
  /** Idempotency key del solicitante (replay-safe). */
  requestId?: string;
  operation: OperationRequest;
  /** Texto a evaluar por HyperCore preflight (determinista/local). */
  preflightText?: string;
  /** Si true, consulta salud de LATIDO-G (sidecar). Default: false. */
  includeLatido?: boolean;
}

export interface NativeMissionRecord {
  schema: "tamv.isabella.native-mission.v1";
  missionId: string;
  requestId: string | null;
  createdAt: string;
  finishedAt: string;
  status: "planned" | "blocked" | "review_required";
  replayContract: {
    note: string;
    steps: Array<{ name: MissionStepName; replay: MissionReplay }>;
  };
  federation: {
    summary: ReturnType<typeof federationMap>["summary"];
    assessment: OperationAssessment;
  };
  hypercore: {
    configured: boolean;
    verdict: string | null;
    receiptHash: string | null;
  };
  latido: {
    requested: boolean;
    configured: boolean;
    status: number | null;
    code: string | null;
  };
  steps: MissionStepRecord[];
  recordHash: string;
}

export function missionToEvidenceNodeInput(record: NativeMissionRecord) {
  return {
    kind: "decision" as const,
    ref: record.missionId,
    title: `Isabella native mission ${record.status}`,
    status: record.status === "blocked" ? ("failed" as const) : ("declared" as const),
    actor: "isabella:native-mission",
    metadata: {
      schema: record.schema,
      requestId: record.requestId,
      recordHash: record.recordHash,
      verdict: record.federation.assessment.verdict,
      hypercoreVerdict: record.hypercore.verdict,
      latidoCode: record.latido.code,
      stepDigests: record.steps.map((s) => ({ name: s.name, status: s.status, digest: s.digest })),
    },
  };
}

export interface NativeMissionOptions {
  now?: () => Date;
  env?: Readonly<Record<string, string | undefined>>;
  latidoHealthFn?: (options: { env?: Readonly<Record<string, string | undefined>> }) => Promise<LatidoResult<Record<string, unknown>>>;
  hypercorePreflightFn?: (text: string, env?: Readonly<Record<string, string | undefined>>) => Promise<{ verdict?: string; receipt?: { hash?: string } } | null>;
}

const MAX_TEXT = 8_000;
const MAX_MISSION_ID = 128;
const MISSION_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function textOf(value: unknown, max = MAX_TEXT): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function missionIdOf(value: unknown, now: Date, requestId: string | null): string {
  const given = textOf(value, MAX_MISSION_ID);
  if (given && MISSION_ID_RE.test(given)) return given;
  if (requestId) return `mission-${sha256Hex(canonicalJson({ requestId, salt: "tamv-native-mission" })).slice(0, 24)}`;
  return `mission-${sha256Hex(canonicalJson({ now: now.toISOString(), salt: "tamv-native-mission" })).slice(0, 24)}`;
}

function stepDigest(name: MissionStepName, status: MissionStepStatus, detail: unknown): string {
  return sha256Hex(canonicalJson({ name, status, detail }));
}

export async function runNativeMission(
  input: unknown,
  options: NativeMissionOptions = {},
): Promise<{ ok: true; record: NativeMissionRecord } | { ok: false; code: "INVALID_MISSION"; message: string }> {
  const now = options.now ?? (() => new Date());
  const env = options.env ?? process.env;
  const latidoHealthFn = options.latidoHealthFn ?? latidoHealth;
  const hypercorePreflightFn = options.hypercorePreflightFn ?? runIsabellaHypercorePreflight;

  const body = asRecord(input);
  const operation = body.operation;
  const preflightText = textOf(body.preflightText) || textOf(asRecord(operation).description) || textOf(asRecord(asRecord(operation).action).action);
  const includeLatido = body.includeLatido === true;
  const requestIdRaw = textOf(body.requestId, MAX_MISSION_ID);
  const requestId = requestIdRaw && MISSION_ID_RE.test(requestIdRaw) ? requestIdRaw : null;
  const createdAt = now().toISOString();
  const missionId = missionIdOf(body.missionId, new Date(createdAt), requestId);
  const steps: MissionStepRecord[] = [];

  // 1) Federation / reason-of-state assessment (pure, deterministic).
  const fedStart = now().toISOString();
  const assessment = assessOperation(operation, new Date(fedStart));
  const fedEnd = now().toISOString();
  const fedStatus: MissionStepStatus = assessment.verdict === "block" ? "error" : "ok";
  steps.push({
    name: "federation_assessment",
    replay: "safe",
    status: fedStatus,
    startedAt: fedStart,
    finishedAt: fedEnd,
    digest: stepDigest("federation_assessment", fedStatus, { verdict: assessment.verdict, auditHash: assessment.auditHash }),
    detail: `verdict=${assessment.verdict}; risk=${assessment.scores?.riskLevel ?? "invalid"}`,
  });
  if (assessment.verdict === "block" || assessment.scores === null) {
    const finishedAt = now().toISOString();
    const record = finalizeRecord({ missionId, requestId, createdAt, finishedAt, assessment, hypercore: { configured: false, verdict: null, receiptHash: null }, latido: { requested: includeLatido, configured: false, status: null, code: null }, steps, status: "blocked" });
    return { ok: true, record };
  }

  // 2) HyperCore deterministic preflight (local, no external side effects).
  const hcStart = now().toISOString();
  let hypercore: NativeMissionRecord["hypercore"] = { configured: false, verdict: null, receiptHash: null };
  try {
    const result = preflightText ? await hypercorePreflightFn(preflightText, env) : null;
    hypercore = result
      ? { configured: true, verdict: typeof result.verdict === "string" ? result.verdict : "MECHANICALLY_VERIFIED", receiptHash: typeof result.receipt?.hash === "string" ? result.receipt.hash : null }
      : { configured: false, verdict: null, receiptHash: null };
    const hcEnd = now().toISOString();
    steps.push({
      name: "hypercore_preflight",
      replay: "safe",
      status: result ? "ok" : "skipped",
      startedAt: hcStart,
      finishedAt: hcEnd,
      digest: stepDigest("hypercore_preflight", result ? "ok" : "skipped", hypercore),
      detail: result ? `verdict=${hypercore.verdict ?? "unknown"}` : "hypercore_not_configured_or_no_text",
    });
  } catch {
    const hcEnd = now().toISOString();
    hypercore = { configured: false, verdict: null, receiptHash: null };
    steps.push({
      name: "hypercore_preflight",
      replay: "safe",
      status: "error",
      startedAt: hcStart,
      finishedAt: hcEnd,
      digest: stepDigest("hypercore_preflight", "error", "HYPERCORE_PREFLIGHT_ERROR"),
      detail: "HYPERCORE_PREFLIGHT_ERROR",
    });
  }

  // 3) Optional LATIDO-G health signal (read-only network probe; safe to retry).
  let latido: NativeMissionRecord["latido"] = { requested: includeLatido, configured: false, status: null, code: null };
  const latStart = now().toISOString();
  if (includeLatido) {
    try {
      const res = await latidoHealthFn({ env });
      latido = res.ok
        ? { requested: true, configured: true, status: 200, code: "OK" }
        : { requested: true, configured: res.code !== "LATIDO_G_NOT_CONFIGURED", status: res.status, code: res.code };
      const latEnd = now().toISOString();
      steps.push({
        name: "latido_signal",
        replay: "safe",
        status: res.ok ? "ok" : "error",
        startedAt: latStart,
        finishedAt: latEnd,
        digest: stepDigest("latido_signal", res.ok ? "ok" : "error", { status: latido.status, code: latido.code }),
        detail: `code=${latido.code ?? "unknown"}`,
      });
    } catch {
      const latEnd = now().toISOString();
      latido = { requested: true, configured: false, status: 504, code: "LATIDO_G_UNAVAILABLE" };
      steps.push({
        name: "latido_signal",
        replay: "safe",
        status: "error",
        startedAt: latStart,
        finishedAt: latEnd,
        digest: stepDigest("latido_signal", "error", latido),
        detail: "LATIDO_G_UNAVAILABLE",
      });
    }
  } else {
    const latEnd = now().toISOString();
    steps.push({
      name: "latido_signal",
      replay: "safe",
      status: "skipped",
      startedAt: latStart,
      finishedAt: latEnd,
      digest: stepDigest("latido_signal", "skipped", "not_requested"),
      detail: "not_requested",
    });
  }

  const finishedAt = now().toISOString();
  const status: NativeMissionRecord["status"] =
    assessment.verdict === "escalate_human" || assessment.verdict === "restrict" ? "review_required" : "planned";
  const record = finalizeRecord({ missionId, requestId, createdAt, finishedAt, assessment, hypercore, latido, steps, status });
  return { ok: true, record };
}

function finalizeRecord(input: {
  missionId: string;
  requestId: string | null;
  createdAt: string;
  finishedAt: string;
  assessment: OperationAssessment;
  hypercore: NativeMissionRecord["hypercore"];
  latido: NativeMissionRecord["latido"];
  steps: MissionStepRecord[];
  status: NativeMissionRecord["status"];
}): NativeMissionRecord {
  const federation = federationMap();
  const base = {
    schema: "tamv.isabella.native-mission.v1" as const,
    missionId: input.missionId,
    requestId: input.requestId,
    createdAt: input.createdAt,
    finishedAt: input.finishedAt,
    status: input.status,
    replayContract: {
      note: "Registro auditable/replay-safe. No ejecuta side effects externos; persistencia durable real requiere BookPI/evidence graph/MSR. Pasos marcados safe pueden reintentarse; never no debe duplicarse.",
      steps: [
        { name: "federation_assessment" as const, replay: "safe" as const },
        { name: "hypercore_preflight" as const, replay: "safe" as const },
        { name: "latido_signal" as const, replay: "safe" as const },
      ],
    },
    federation: {
      summary: federation.summary,
      assessment: input.assessment,
    },
    hypercore: input.hypercore,
    latido: input.latido,
    steps: input.steps,
  };
  return { ...base, recordHash: sha256Hex(canonicalJson(base)) };
}
