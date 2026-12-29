import { createHash, createHmac, randomUUID } from "node:crypto";

/**
 * Isabella Cero Kernel (TAMV Online Network) — local deterministic fusion kernel.
 *
 * Fuses (evidence/adapted, local-only):
 * - Foundational Omega patterns: fail-closed gates, bounded execution, explicit attempts.
 * - Federative Core V3 patterns: CROWN federation/scope boundary, HMAC BookPI hash chain,
 *   reserved-stage hex pipeline, bounded lanes/backpressure.
 *
 * Status: UNVERIFIED. No production/certification/deployment/legal-compliance claim.
 * No network I/O. No access to secrets. Not wired into services/isabella/.
 */

export const CERO_KERNEL_VERSION = "isabella-cero-kernel-v1" as const;
export const CERO_FEDERATIONS = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"] as const;
export type CeroFederation = (typeof CERO_FEDERATIONS)[number];
export const CERO_STAGES = ["ingress", "validate", "authorize", "transform", "execute", "commit"] as const;
export type CeroStage = (typeof CERO_STAGES)[number];
export type CeroLane = "turbo" | "batch" | "guardian";

export interface CeroPrincipal {
  subject: string;
  federation: CeroFederation;
  scopes: readonly string[];
}

export interface CeroDecision {
  allowed: boolean;
  reason: "ALLOWED" | "UNKNOWN_FEDERATION" | "CROSS_FEDERATION_DENIED" | "SCOPE_DENIED" | "INVALID_PRINCIPAL";
}

export interface CeroBookPIEntry {
  seq: number;
  id: string;
  federation: CeroFederation;
  event: string;
  payload: unknown;
  prev: string;
  digest: string;
  signature: string;
}

export interface CeroPipelineResult<T = Record<string, unknown>> {
  ok: boolean;
  lane: CeroLane;
  mode: "hot" | "cold";
  output?: T;
  error?: string;
  attempts: Array<{ stage: CeroStage; ok: boolean; reason?: string }>;
  bookpiEntryId?: string;
}

export class CeroDeniedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CeroDeniedError";
  }
}

export class CeroInvalidError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CeroInvalidError";
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v)).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k])).join(",")}}`;
}

function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

function hmacSha256Hex(key: Buffer, input: string): string {
  return createHmac("sha256", key).update(input).digest("hex");
}

export function isCeroFederation(value: unknown): value is CeroFederation {
  return typeof value === "string" && (CERO_FEDERATIONS as readonly string[]).includes(value);
}

export function authorizeCrown(principal: CeroPrincipal, action: string, resourceFederation: CeroFederation): CeroDecision {
  if (!principal || typeof principal.subject !== "string" || !principal.subject.trim()) {
    return { allowed: false, reason: "INVALID_PRINCIPAL" };
  }
  if (!isCeroFederation(principal.federation) || !isCeroFederation(resourceFederation)) {
    return { allowed: false, reason: "UNKNOWN_FEDERATION" };
  }
  if (principal.federation !== resourceFederation) {
    return { allowed: false, reason: "CROSS_FEDERATION_DENIED" };
  }
  const scopes = Array.isArray(principal.scopes) ? principal.scopes : [];
  if (!action || !scopes.includes(action)) {
    return { allowed: false, reason: "SCOPE_DENIED" };
  }
  return { allowed: true, reason: "ALLOWED" };
}

export class CeroBookPI {
  private readonly key: Buffer;
  private readonly entries: CeroBookPIEntry[] = [];
  private prev = "0".repeat(64);

  constructor(key: Buffer | string) {
    const buf = Buffer.isBuffer(key) ? key : Buffer.from(key, "utf8");
    if (buf.length < 32) throw new CeroInvalidError("BOOKPI_KEY_TOO_SHORT");
    this.key = buf;
  }

  append(federation: CeroFederation, event: string, payload: unknown): CeroBookPIEntry {
    if (!isCeroFederation(federation)) throw new CeroInvalidError("INVALID_FEDERATION");
    const id = randomUUID();
    const body = { id, federation, event, payload, prev: this.prev };
    const digest = sha256Hex(stableStringify(body));
    const signature = hmacSha256Hex(this.key, digest);
    const entry: CeroBookPIEntry = {
      seq: this.entries.length + 1,
      id,
      federation,
      event,
      payload,
      prev: this.prev,
      digest,
      signature,
    };
    this.entries.push(entry);
    this.prev = digest;
    return entry;
  }

  verify(): boolean {
    let prev = "0".repeat(64);
    for (const entry of this.entries) {
      const body = { id: entry.id, federation: entry.federation, event: entry.event, payload: entry.payload, prev };
      const expected = sha256Hex(stableStringify(body));
      if (entry.prev !== prev) return false;
      if (entry.digest !== expected) return false;
      const sig = hmacSha256Hex(this.key, entry.digest);
      if (sig !== entry.signature) return false;
      prev = entry.digest;
    }
    return prev === this.prev;
  }

  list(): readonly CeroBookPIEntry[] {
    return [...this.entries];
  }
}

export type CeroHandler = (data: Record<string, unknown>) => Record<string, unknown> | Promise<Record<string, unknown>>;

export class CeroHexPipeline {
  readonly mode: "hot" | "cold";
  private readonly book: CeroBookPI;
  private readonly handlers = new Map<CeroStage, CeroHandler>();

  constructor(mode: "hot" | "cold", book: CeroBookPI) {
    if (mode !== "hot" && mode !== "cold") throw new CeroInvalidError("INVALID_MODE");
    this.mode = mode;
    this.book = book;
  }

  register(stage: CeroStage, handler: CeroHandler): void {
    if (!CERO_STAGES.includes(stage)) throw new CeroInvalidError("INVALID_STAGE");
    if (stage === "authorize" || stage === "commit") throw new CeroInvalidError("RESERVED_STAGE");
    this.handlers.set(stage, handler);
  }

  async run(principal: CeroPrincipal, action: string, payload: unknown): Promise<{ output: Record<string, unknown>; attempts: Array<{ stage: CeroStage; ok: boolean; reason?: string }>; bookpiEntryId: string }> {
    if (!isObject(payload)) throw new CeroInvalidError("PAYLOAD_MUST_BE_OBJECT");
    let data: Record<string, unknown> = { ...payload };
    const attempts: Array<{ stage: CeroStage; ok: boolean; reason?: string }> = [];

    for (const stage of CERO_STAGES) {
      try {
        if (stage === "authorize") {
          const decision = authorizeCrown(principal, action, principal.federation);
          if (!decision.allowed) throw new CeroDeniedError(decision.reason);
          attempts.push({ stage, ok: true, reason: decision.reason });
          continue;
        }
        if (stage === "commit") {
          const entry = this.book.append(principal.federation, "PIPELINE_COMMITTED", {
            mode: this.mode,
            action,
            subject: principal.subject,
            resultHash: sha256Hex(stableStringify(data)),
          });
          attempts.push({ stage, ok: true });
          return { output: data, attempts, bookpiEntryId: entry.id };
        }
        const handler = this.handlers.get(stage);
        if (handler) {
          const next = await handler(data);
          if (!isObject(next)) throw new CeroInvalidError("INVALID_STAGE_OUTPUT");
          data = next;
        }
        attempts.push({ stage, ok: true });
      } catch (err) {
        const reason = err instanceof Error ? err.message : "UNKNOWN_ERROR";
        attempts.push({ stage, ok: false, reason });
        throw err instanceof Error ? err : new CeroInvalidError("UNKNOWN_ERROR");
      }
    }
    throw new CeroInvalidError("PIPELINE_INCOMPLETE");
  }
}

export class CeroHyperCore {
  private readonly hot: CeroHexPipeline;
  private readonly cold: CeroHexPipeline;
  private readonly active = new Map<CeroLane, number>();
  private readonly limits: Record<CeroLane, number>;

  constructor(hot: CeroHexPipeline, cold: CeroHexPipeline, limits?: Partial<Record<CeroLane, number>>) {
    this.hot = hot;
    this.cold = cold;
    this.limits = { turbo: limits?.turbo ?? 2, batch: limits?.batch ?? 4, guardian: limits?.guardian ?? 1 };
    for (const lane of ["turbo", "batch", "guardian"] as const) this.active.set(lane, 0);
  }

  async submit<T = Record<string, unknown>>(lane: CeroLane, principal: CeroPrincipal, action: string, payload: unknown): Promise<CeroPipelineResult<T>> {
    const limit = this.limits[lane];
    if (!limit) return { ok: false, lane, mode: lane === "turbo" ? "hot" : "cold", error: "INVALID_LANE", attempts: [] };
    const current = this.active.get(lane) ?? 0;
    if (current >= limit) {
      return { ok: false, lane, mode: lane === "turbo" ? "hot" : "cold", error: "BACKPRESSURE", attempts: [] };
    }
    this.active.set(lane, current + 1);
    const pipeline = lane === "turbo" ? this.hot : this.cold;
    try {
      const result = await pipeline.run(principal, action, payload);
      return { ok: true, lane, mode: pipeline.mode, output: result.output as T, attempts: result.attempts, bookpiEntryId: result.bookpiEntryId };
    } catch (err) {
      const reason = err instanceof Error ? err.message : "UNKNOWN_ERROR";
      return { ok: false, lane, mode: pipeline.mode, error: reason, attempts: [] };
    } finally {
      this.active.set(lane, Math.max(0, (this.active.get(lane) ?? 1) - 1));
    }
  }

  snapshot(): Record<CeroLane, { active: number; limit: number }> {
    return {
      turbo: { active: this.active.get("turbo") ?? 0, limit: this.limits.turbo },
      batch: { active: this.active.get("batch") ?? 0, limit: this.limits.batch },
      guardian: { active: this.active.get("guardian") ?? 0, limit: this.limits.guardian },
    };
  }
}

export class IsabellaCeroKernel {
  readonly version = CERO_KERNEL_VERSION;
  readonly book: CeroBookPI;
  readonly hot: CeroHexPipeline;
  readonly cold: CeroHexPipeline;
  readonly hyper: CeroHyperCore;
  readonly operationalVerification = "UNVERIFIED" as const;
  readonly brand = "Isabella Cero / TAMV Online Network" as const;

  constructor(options?: { bookpiKey?: Buffer | string; laneLimits?: Partial<Record<CeroLane, number>> }) {
    const key = options?.bookpiKey ?? createHash("sha256").update("isabella-cero-local-dev-key").digest();
    this.book = new CeroBookPI(key);
    this.hot = new CeroHexPipeline("hot", this.book);
    this.cold = new CeroHexPipeline("cold", this.book);
    this.hyper = new CeroHyperCore(this.hot, this.cold, options?.laneLimits);
  }

  status() {
    return {
      version: this.version,
      brand: this.brand,
      operationalVerification: this.operationalVerification,
      federations: CERO_FEDERATIONS,
      lanes: this.hyper.snapshot(),
      bookpiEntries: this.book.list().length,
      bookpiVerified: this.book.verify(),
    };
  }
}
