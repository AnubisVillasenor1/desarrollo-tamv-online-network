import { createHash, createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { evaluateChoice, evaluateNoul, evaluateScore } from "../cognitive/decision-engine.ts";
import type { ChoiceInput, NoulInput, ScoreInput } from "../cognitive/contracts.ts";

export const FEDERATIONS = Object.freeze({
  F1: ["F1-A", "F1-B"],
  F2: ["F2-A", "F2-B"],
  F3: ["F3-A", "F3-B"],
  F4: ["F4-A", "F4-B"],
  F5: ["F5-A", "F5-B"],
  F6: ["F6-A", "F6-B"],
  F7: ["F7-A", "F7-B"],
} as const);

export type FederationId = keyof typeof FEDERATIONS;
export type RuntimeId = (typeof FEDERATIONS)[FederationId][number];
export type HAALOperation = "choice" | "noul" | "score";

export class HAALFailure extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "HAALFailure";
    this.code = code;
    this.status = status;
  }
}

function fail(code: string, message: string, status = 400): never {
  throw new HAALFailure(code, message, status);
}

export function canonical(value: unknown): string {
  return JSON.stringify(sortValue(value));
}
function sortValue(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(sortValue);
  if (x && typeof x === "object") {
    return Object.fromEntries(Object.keys(x as Record<string, unknown>).sort().map((k) => [k, sortValue((x as Record<string, unknown>)[k])]));
  }
  return x;
}
export function sha256(value: unknown): string {
  return createHash("sha256").update(typeof value === "string" ? value : canonical(value)).digest("hex");
}
export function signPayload(payload: unknown, key: string): string {
  return createHmac("sha256", key).update(canonical(payload)).digest("hex");
}
export function verifyPayload(payload: unknown, signature: unknown, key: string): boolean {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = Buffer.from(signPayload(payload, key), "hex");
  const got = Buffer.from(signature, "hex");
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export interface HAALBackend {
  id: string;
  profile: "CPU" | "GPU" | "NPU" | "HYBRID";
  healthy: boolean;
  modelFormats: string[];
  modalities: string[];
  maxMemoryBytes: number;
}

export interface HAALCapabilities {
  schema: "tamv.haal.capabilities.v1";
  nodeId: string;
  os: string;
  architecture: string;
  cpu: { cores: number; model: string };
  memoryBytes: number;
  freeMemoryBytes: number;
  backends: HAALBackend[];
  measuredAt: string;
}

export function detect(): HAALCapabilities {
  const cpus = os.cpus();
  const free = os.freemem();
  return {
    schema: "tamv.haal.capabilities.v1",
    nodeId: os.hostname(),
    os: process.platform,
    architecture: process.arch,
    cpu: { cores: cpus.length, model: cpus[0]?.model ?? "unknown" },
    memoryBytes: os.totalmem(),
    freeMemoryBytes: free,
    backends: [{ id: "cpu-native", profile: "CPU", healthy: true, modelFormats: ["DETERMINISTIC"], modalities: ["structured"], maxMemoryBytes: free }],
    measuredAt: new Date().toISOString(),
  };
}

export interface HAALRequest {
  traceId: string;
  tenantId: string;
  federation: FederationId;
  runtime: RuntimeId;
  operation: HAALOperation;
  budget: { maxMemoryBytes: number; maxDurationMs: number };
}

export function validateRequest(r: unknown): HAALRequest {
  if (!r || typeof r !== "object") fail("REQUEST_INVALID", "Request object required");
  const req = r as Record<string, unknown>;
  const federation = req.federation;
  const runtime = req.runtime;
  if (typeof federation !== "string" || !(federation in FEDERATIONS)) fail("REQUEST_INVALID", "Invalid federation");
  if (typeof runtime !== "string" || !(FEDERATIONS[federation as FederationId] as readonly string[]).includes(runtime)) fail("REQUEST_INVALID", "Invalid runtime for federation");
  if (typeof req.traceId !== "string" || req.traceId.length < 8 || req.traceId.length > 128) fail("REQUEST_INVALID", "traceId invalid");
  if (typeof req.tenantId !== "string" || req.tenantId.length < 1 || req.tenantId.length > 128) fail("REQUEST_INVALID", "tenantId invalid");
  if (req.operation !== "choice" && req.operation !== "noul" && req.operation !== "score") fail("REQUEST_INVALID", "operation invalid");
  const budget = req.budget as Record<string, unknown> | undefined;
  if (!budget || typeof budget !== "object") fail("BUDGET_INVALID", "budget required");
  const maxMemoryBytes = budget.maxMemoryBytes;
  const maxDurationMs = budget.maxDurationMs;
  if (!Number.isSafeInteger(maxMemoryBytes) || (maxMemoryBytes as number) <= 0) fail("BUDGET_INVALID", "maxMemoryBytes invalid");
  if (!Number.isSafeInteger(maxDurationMs) || (maxDurationMs as number) <= 0 || (maxDurationMs as number) > 120_000) fail("BUDGET_INVALID", "maxDurationMs invalid (1..120000)");
  return {
    traceId: req.traceId,
    tenantId: req.tenantId,
    federation: federation as FederationId,
    runtime: runtime as RuntimeId,
    operation: req.operation,
    budget: { maxMemoryBytes: maxMemoryBytes as number, maxDurationMs: maxDurationMs as number },
  };
}

export const MATURITY = Object.freeze(["IDENTIFIED", "PROPOSED", "VERIFIED", "VALIDATED"] as const);
export type HAALMaturity = (typeof MATURITY)[number];

export interface HAALModelManifest {
  id: string;
  sha256: string;
  format: "DETERMINISTIC" | "GGUF" | "ONNX";
  license: string;
}

export function checkModel(m: unknown): HAALModelManifest {
  const manifest = m as Partial<HAALModelManifest> | null | undefined;
  if (
    !manifest ||
    typeof manifest.id !== "string" ||
    manifest.id.length === 0 ||
    typeof manifest.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/i.test(manifest.sha256) ||
    !["DETERMINISTIC", "GGUF", "ONNX"].includes(String(manifest.format)) ||
    typeof manifest.license !== "string" ||
    manifest.license.length === 0
  ) {
    fail("MODEL_MANIFEST_INVALID", "Manifiesto de modelo incompleto");
  }
  return { id: manifest.id, sha256: manifest.sha256, format: manifest.format as HAALModelManifest["format"], license: manifest.license };
}

export interface PolicyToken {
  tenantId: string;
  federation: FederationId;
  runtime: RuntimeId;
  operation: HAALOperation;
  expiresAt: number;
  nonce: string;
  signature: string;
}

export class PolicyAuthority {
  private readonly key: string;
  constructor(key: string) {
    if (!key || key.length < 32) fail("KEY_INVALID", "HAAL policy key too short (min 32 chars)", 503);
    this.key = key;
  }
  issue(input: { tenantId: string; federation: FederationId; runtime: RuntimeId; operation: HAALOperation; ttlMs?: number }): PolicyToken {
    if (!input.tenantId) fail("POLICY_INVALID", "tenantId required");
    if (!(input.federation in FEDERATIONS)) fail("POLICY_INVALID", "federation invalid");
    if (!(FEDERATIONS[input.federation] as readonly string[]).includes(input.runtime)) fail("POLICY_INVALID", "runtime invalid");
    if (!["choice", "noul", "score"].includes(input.operation)) fail("POLICY_INVALID", "operation invalid");
    const payload = {
      tenantId: input.tenantId,
      federation: input.federation,
      runtime: input.runtime,
      operation: input.operation,
      expiresAt: Date.now() + Math.min(Math.max(input.ttlMs ?? 30_000, 1_000), 60_000),
      nonce: randomUUID(),
    };
    return { ...payload, signature: signPayload(payload, this.key) };
  }
  verify(token: unknown, request: HAALRequest): boolean {
    if (!token || typeof token !== "object") return false;
    const t = token as Record<string, unknown>;
    const { signature, ...payload } = t;
    return verifyPayload(payload, signature, this.key)
      && typeof payload.expiresAt === "number" && payload.expiresAt > Date.now()
      && payload.tenantId === request.tenantId
      && payload.federation === request.federation
      && payload.runtime === request.runtime
      && payload.operation === request.operation;
  }
}

export interface HAALJournalEntry {
  sequence: number;
  previous: string;
  event: Record<string, unknown>;
  timestamp: string;
  digest: string;
}

export class EvidenceJournal {
  private readonly items: HAALJournalEntry[] = [];
  private readonly filePath: string | null;
  private readonly maxBytes: number;

  constructor(opts: { filePath?: string | null; maxBytes?: number } = {}) {
    this.filePath = opts.filePath ? path.resolve(/* turbopackIgnore: true */ opts.filePath) : null;
    this.maxBytes = Math.max(1024, opts.maxBytes ?? 2_000_000);
    if (this.filePath) this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!this.filePath || !fs.existsSync(/* turbopackIgnore: true */ this.filePath)) return;
    const raw = fs.readFileSync(this.filePath, "utf8");
    const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
    const loaded: HAALJournalEntry[] = [];
    for (const line of lines) loaded.push(JSON.parse(line) as HAALJournalEntry);
    // verify before accepting
    let previous = "0".repeat(64);
    for (const item of loaded) {
      const { digest, ...rest } = item;
      if (rest.previous !== previous || sha256(canonical(rest)) !== digest) throw new HAALFailure("JOURNAL_CORRUPT", "HAAL journal integrity check failed", 500);
      previous = digest;
    }
    this.items.push(...loaded);
  }

  append(event: Record<string, unknown>): string {
    const previous = this.items.at(-1)?.digest ?? "0".repeat(64);
    const base = { sequence: this.items.length + 1, previous, event, timestamp: new Date().toISOString() };
    const digest = sha256(canonical(base));
    const row: HAALJournalEntry = { ...base, digest };
    if (this.filePath) {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const line = JSON.stringify(row) + "\n";
      const currentSize = fs.existsSync(/* turbopackIgnore: true */ this.filePath) ? fs.statSync(/* turbopackIgnore: true */ this.filePath).size : 0;
      if (currentSize + Buffer.byteLength(line, "utf8") > this.maxBytes) throw new HAALFailure("JOURNAL_LIMIT", "HAAL journal size limit reached", 507);
      fs.appendFileSync(this.filePath, line, "utf8");
    }
    this.items.push(row);
    return digest;
  }
  verify(): boolean {
    let previous = "0".repeat(64);
    for (const item of this.items) {
      const { digest, ...rest } = item;
      if (rest.previous !== previous || sha256(canonical(rest)) !== digest) return false;
      previous = digest;
    }
    return true;
  }
  export(): HAALJournalEntry[] {
    return structuredClone(this.items);
  }
}

export type DecisionQuestion =
  | ({ type: "choice" } & ChoiceInput)
  | ({ type: "noul" } & NoulInput)
  | ({ type: "score" } & ScoreInput);

export function runDeterministicDecision(question: unknown): Record<string, unknown> {
  if (!question || typeof question !== "object") fail("QUESTION_INVALID", "Question required");
  const q = question as Record<string, unknown>;
  if (q.type === "choice") {
    const r = evaluateChoice({ options: q.options as string[], probabilities: q.probabilities as number[] | undefined, evidenceIds: q.evidenceIds as string[] | undefined, evidenceAbsent: q.evidenceAbsent as boolean | undefined });
    if (!r.ok) fail(r.code, r.message);
    return { ...r.value, calibrated: false };
  }
  if (q.type === "noul") {
    const r = evaluateNoul({ hypothesis: String(q.hypothesis ?? ""), supportProbability: (q.supportProbability ?? null) as number | null, evidenceIds: q.evidenceIds as string[] | undefined, evidenceAbsent: q.evidenceAbsent as boolean | undefined });
    if (!r.ok) fail(r.code, r.message);
    return { ...r.value, calibrated: false };
  }
  if (q.type === "score") {
    const r = evaluateScore({ labels: q.labels as string[], probabilities: q.probabilities as number[], rubric: typeof q.rubric === "string" ? q.rubric : undefined });
    if (!r.ok) fail(r.code, r.message);
    return { ...r.value, calibrated: false };
  }
  fail("QUESTION_INVALID", "Unknown question type");
}

export interface HAALExecuteResult {
  status: "COMPLETED";
  backend: string;
  profile: "CPU";
  reservation: string;
  evidenceId: string;
  elapsedMs: number;
  result: Record<string, unknown>;
}

export class HAAL {
  private readonly authority: PolicyAuthority;
  private readonly backends: HAALBackend[];
  private readonly journal: EvidenceJournal;
  private readonly maxConcurrent: number;
  private active = 0;
  private readonly reservations = new Map<string, { traceId: string; tenantId: string }>();

  constructor(opts: { authority: PolicyAuthority; backends?: HAALBackend[]; journal?: EvidenceJournal; maxConcurrent?: number }) {
    this.authority = opts.authority;
    this.backends = opts.backends ?? detect().backends;
    this.journal = opts.journal ?? new EvidenceJournal();
    this.maxConcurrent = Math.max(1, Math.min(opts.maxConcurrent ?? 2, 32));
  }

  capabilities(): HAALCapabilities {
    return detect();
  }

  getJournal(): EvidenceJournal {
    return this.journal;
  }

  issuePolicy(input: { tenantId: string; federation: FederationId; runtime: RuntimeId; operation: HAALOperation; ttlMs?: number }): PolicyToken {
    return this.authority.issue(input);
  }

  async execute(requestInput: unknown, token: unknown, question: unknown): Promise<HAALExecuteResult & { replayed?: boolean }> {
    const request = validateRequest(requestInput);
    if (!this.authority.verify(token, request)) fail("DENIED_POLICY", "Policy token invalid/expired/mismatched", 403);

    // Idempotencia/replay por traceId: si ya se completó, no re-ejecuta.
    const prior = this.journal.export().find((e) => e.event.traceId === request.traceId && e.event.status === "COMPLETED");
    if (prior) {
      const priorResult = (prior.event.output && typeof prior.event.output === "object") ? (prior.event.output as Record<string, unknown>) : { replayed: true, outputHash: prior.event.outputHash ?? null };
      return {
        status: "COMPLETED",
        backend: String(prior.event.backend ?? "cpu-native"),
        profile: "CPU",
        reservation: "replay",
        evidenceId: prior.digest,
        elapsedMs: 0,
        result: priorResult,
        replayed: true,
      };
    }

    if (this.active >= this.maxConcurrent) fail("BACKPRESSURE", "No capacity", 429);
    const backend = this.backends.find((b) => b.id === "cpu-native" && b.healthy && b.maxMemoryBytes >= request.budget.maxMemoryBytes);
    if (!backend) fail("BACKEND_UNAVAILABLE", "No compatible backend", 503);

    const reservation = randomUUID();
    this.reservations.set(reservation, { traceId: request.traceId, tenantId: request.tenantId });
    this.active += 1;
    const started = Date.now();
    try {
      const result = await Promise.race([
        Promise.resolve().then(() => runDeterministicDecision(question)),
        new Promise<never>((_, reject) => setTimeout(() => reject(new HAALFailure("DEADLINE_EXCEEDED", "Deadline exceeded", 408)), request.budget.maxDurationMs)),
      ]);
      const evidenceId = this.journal.append({
        traceId: request.traceId,
        federation: request.federation,
        runtime: request.runtime,
        backend: backend.id,
        tenantIdHash: sha256(request.tenantId),
        operation: request.operation,
        outputHash: sha256(canonical(result)),
        output: result,
        status: "COMPLETED",
      });
      return { status: "COMPLETED", backend: backend.id, profile: "CPU", reservation, evidenceId, elapsedMs: Date.now() - started, result };
    } catch (error) {
      const code = error instanceof HAALFailure ? error.code : "EXECUTION_FAILED";
      this.journal.append({ traceId: request.traceId, status: "FAILED", code });
      throw error;
    } finally {
      this.reservations.delete(reservation);
      this.active -= 1;
    }
  }
}
