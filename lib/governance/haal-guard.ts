import { createHash, createHmac, timingSafeEqual, randomUUID } from "node:crypto";

export const HAAL_FEDERATIONS = Object.freeze(Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`F${i + 1}`, Object.freeze([`F${i + 1}-A`, `F${i + 1}-B`]) ]))) as Record<string, readonly string[]>;
export type HaalOperation = "choice" | "noul" | "score";

export class HaalError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}
const fail = (code: string, message: string): never => { throw new HaalError(code, message); };

export function haalHash(x: unknown): string {
  return createHash("sha256").update(typeof x === "string" ? x : JSON.stringify(sortValue(x))).digest("hex");
}
function sortValue(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(sortValue);
  if (x && typeof x === "object") return Object.fromEntries(Object.keys(x as Record<string, unknown>).sort().map((k) => [k, sortValue((x as Record<string, unknown>)[k])]));
  return x;
}
export function haalCanonical(x: unknown): string { return JSON.stringify(sortValue(x)); }
export function haalSign(payload: unknown, key: string): string { return createHmac("sha256", key).update(haalCanonical(payload)).digest("hex"); }
export function haalVerify(payload: unknown, signature: string, key: string): boolean {
  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(Buffer.from(haalSign(payload, key), "hex"), Buffer.from(signature, "hex"));
}

export interface HaalRequest {
  federation: string;
  runtime: string;
  traceId: string;
  tenantId: string;
  operation: HaalOperation;
  budget: { maxMemoryBytes: number; maxDurationMs: number };
}
export interface HaalToken {
  tenantId: string; federation: string; runtime: string; operation: HaalOperation; expiresAt: number; nonce: string; signature: string;
}

export function validateHaalRequest(r: any): HaalRequest {
  if (!r || typeof r !== "object" || !/^F[1-7]$/.test(r.federation) || !HAAL_FEDERATIONS[r.federation]?.includes(r.runtime)
    || typeof r.traceId !== "string" || r.traceId.length < 8 || typeof r.tenantId !== "string" || !r.tenantId
    || !["choice","noul","score"].includes(r.operation)) fail("REQUEST_INVALID", "Invalid HAAL request contract");
  if (!r.budget || !Number.isSafeInteger(r.budget.maxMemoryBytes) || r.budget.maxMemoryBytes <= 0
    || !Number.isSafeInteger(r.budget.maxDurationMs) || r.budget.maxDurationMs <= 0 || r.budget.maxDurationMs > 120000) fail("BUDGET_INVALID", "Invalid budget");
  return r as HaalRequest;
}

export class HaalPolicyAuthority {
  private key: string;
  constructor(key: string) {
    if (!key || key.length < 32) fail("KEY_INVALID", "Policy key too short");
    this.key = key;
  }
  issue(input: { tenantId: string; federation: string; runtime: string; operation: HaalOperation; ttlMs?: number; nowMs?: number }): HaalToken {
    const nowMs = input.nowMs ?? Date.now();
    if (!HAAL_FEDERATIONS[input.federation]?.includes(input.runtime) || !["choice","noul","score"].includes(input.operation) || !input.tenantId) fail("POLICY_INVALID", "Invalid scope");
    const payload = { tenantId: input.tenantId, federation: input.federation, runtime: input.runtime, operation: input.operation, expiresAt: nowMs + Math.min(input.ttlMs ?? 30000, 60000), nonce: randomUUID() };
    return { ...payload, signature: haalSign(payload, this.key) };
  }
  verify(token: any, request: HaalRequest, nowMs = Date.now()): boolean {
    if (!token || typeof token !== "object") return false;
    const { signature, ...payload } = token as HaalToken;
    return haalVerify(payload, signature, this.key)
      && payload.expiresAt > nowMs
      && payload.tenantId === request.tenantId
      && payload.federation === request.federation
      && payload.runtime === request.runtime
      && payload.operation === request.operation;
  }
}

export class HaalEvidenceJournal {
  private items: Array<Record<string, unknown> & { digest: string }> = [];
  append(event: unknown): string {
    const previous = (this.items.at(-1)?.digest as string | undefined) ?? "0".repeat(64);
    const item = { sequence: this.items.length + 1, previous, event, timestamp: new Date().toISOString() };
    const digest = haalHash(haalCanonical(item));
    this.items.push({ ...item, digest });
    return digest;
  }
  verify(): boolean {
    let previous = "0".repeat(64);
    for (const item of this.items) {
      const { digest, ...rest } = item;
      if (rest.previous !== previous || haalHash(haalCanonical(rest)) !== digest) return false;
      previous = digest as string;
    }
    return true;
  }
  export(): Array<Record<string, unknown>> { return structuredClone(this.items); }
}
