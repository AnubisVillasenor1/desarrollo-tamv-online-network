import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export class HypercoreDomainError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export type HypercorePrincipal = {
  tenant: string;
  scopes: string[];
};

export type HypercoreReceipt = {
  sequence: number;
  hash: string;
};

export type HypercoreMetrics = {
  requests: number;
  hits: number;
  rejected: number;
  active: number;
  cacheEntries: number;
};

export type HypercoreResult = {
  kind: "deterministic-text-statistics";
  characters: number;
  words: number;
  sentences: number;
  sha256: string;
  normalizedLength: number;
};

export type HypercoreRunResult = {
  ok: true;
  mode: "LOCAL_DETERMINISTIC";
  result: HypercoreResult;
  cacheHit: boolean;
  verdict: "MECHANICALLY_VERIFIED";
  receipt: HypercoreReceipt;
  policyVersion: string;
};

export interface HypercoreOptions {
  apiKey: string;
  ledgerFile: string;
  policyVersion?: string;
  maxActive?: number;
  cacheLimit?: number;
  clock?: () => number;
}

const digest = (value: string): string => crypto.createHash("sha256").update(value).digest("hex");
const stable = (value: unknown): string => JSON.stringify(value);

export function verifyLedger(file: string): { count: number; hash: string } {
  if (!fs.existsSync(file)) return { count: 0, hash: "GENESIS" };
  let prior = "GENESIS";
  let count = 0;
  const raw = fs.readFileSync(file, "utf8");
  for (const line of raw.split("\n").filter(Boolean)) {
    let entry: Record<string, unknown>;
    try {
      entry = JSON.parse(line) as Record<string, unknown>;
    } catch {
      throw new Error("AUDIT_LEDGER_CORRUPT");
    }
    if (entry.seq !== count + 1 || entry.previousHash !== prior) {
      throw new Error("AUDIT_LEDGER_CORRUPT");
    }
    const { hash, ...fields } = entry;
    if (digest(stable(fields)) !== hash) throw new Error("AUDIT_LEDGER_CORRUPT");
    prior = String(hash);
    count++;
  }
  return { count, hash: prior };
}

export function createHypercore(options: HypercoreOptions) {
  const {
    apiKey,
    ledgerFile,
    policyVersion = "policy-v1",
    maxActive = 4,
    cacheLimit = 128,
    clock = () => Date.now(),
  } = options;

  if (!apiKey || apiKey.length < 24) {
    throw new Error("HYPERCORE_API_KEY must contain at least 24 characters");
  }
  fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
  let chain = verifyLedger(ledgerFile);
  let active = 0;
  const cache = new Map<string, HypercoreResult>();
  const metrics = { requests: 0, hits: 0, rejected: 0 };

  function authenticate(value: unknown): HypercorePrincipal {
    const candidate = typeof value === "string" && value.startsWith("Bearer ") ? value.slice(7) : "";
    const a = Buffer.from(candidate);
    const b = Buffer.from(apiKey);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new HypercoreDomainError(401, "AUTH_REQUIRED");
    }
    return { tenant: "local", scopes: ["text:analyze"] };
  }

  function inputPolicy(body: unknown, principal: HypercorePrincipal): asserts body is { text: string; deadlineMs?: number } {
    if (!principal.scopes.includes("text:analyze")) {
      throw new HypercoreDomainError(403, "POLICY_DENIED");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new HypercoreDomainError(400, "INVALID_REQUEST");
    }
    const keys = Object.keys(body as Record<string, unknown>);
    if (keys.some((key) => !["text", "deadlineMs"].includes(key))) {
      throw new HypercoreDomainError(400, "INVALID_REQUEST");
    }
    const record = body as Record<string, unknown>;
    if (typeof record.text !== "string" || !record.text.trim() || Buffer.byteLength(record.text, "utf8") > 16_384) {
      throw new HypercoreDomainError(400, "INVALID_REQUEST");
    }
    if (
      record.deadlineMs !== undefined &&
      (!Number.isInteger(record.deadlineMs) || (record.deadlineMs as number) < 50 || (record.deadlineMs as number) > 10_000)
    ) {
      throw new HypercoreDomainError(400, "INVALID_REQUEST");
    }
  }

  function analyze(text: string): HypercoreResult {
    const normalized = text.normalize("NFC").trim();
    const words = normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
    const sentences = normalized.split(/[.!?]+/u).map((x) => x.trim()).filter(Boolean);
    return {
      kind: "deterministic-text-statistics",
      characters: [...normalized].length,
      words: words.length,
      sentences: sentences.length,
      sha256: digest(normalized),
      normalizedLength: Buffer.byteLength(normalized, "utf8"),
    };
  }

  function appendReceipt(receipt: Record<string, unknown>): HypercoreReceipt {
    const fields = { seq: chain.count + 1, previousHash: chain.hash, ...receipt };
    const entry = { ...fields, hash: digest(stable(fields)) };
    const fd = fs.openSync(ledgerFile, "a", 0o600);
    try {
      fs.writeSync(fd, JSON.stringify(entry) + "\n");
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    chain = { count: Number(entry.seq), hash: String(entry.hash) };
    return { sequence: entry.seq as number, hash: String(entry.hash) };
  }

  async function run(body: unknown, authorization: unknown): Promise<HypercoreRunResult> {
    const principal = authenticate(authorization);
    metrics.requests++;
    inputPolicy(body, principal); // mandatory before cache
    if (active >= maxActive) {
      metrics.rejected++;
      throw new HypercoreDomainError(429, "QUEUE_SATURATED");
    }
    active++;
    const started = clock();
    try {
      const span = body.deadlineMs ?? 5_000;
      const normalized = body.text.normalize("NFC").trim();
      const key = digest(stable([principal.tenant, principal.scopes, policyVersion, normalized]));
      let result = cache.get(key);
      const hit = Boolean(result);
      if (!result) result = analyze(body.text);
      if (clock() - started >= span) throw new HypercoreDomainError(504, "DEADLINE_EXCEEDED");
      // Independent mechanical verification only. No factual or LLM-safety claims.
      const fresh = analyze(body.text);
      if (stable(fresh) !== stable(result)) throw new HypercoreDomainError(422, "VERIFICATION_FAILED");
      const evidence = {
        verifier: "deterministic-recomputation-v1",
        sha256: digest(stable(fresh)),
        policyVersion,
      };
      if (clock() - started >= span) throw new HypercoreDomainError(504, "DEADLINE_EXCEEDED");
      const receipt = appendReceipt({
        at: new Date().toISOString(),
        tenantHash: digest(principal.tenant),
        operation: "text.analyze",
        inputHash: digest(body.text),
        outputHash: digest(stable(result)),
        policyVersion,
        cacheHit: hit,
        evidence,
      });
      // Only cache after receipt is durable and verification succeeds.
      if (hit) {
        cache.delete(key);
        metrics.hits++;
      }
      cache.set(key, result);
      if (cache.size > cacheLimit) {
        const first = cache.keys().next().value;
        if (first !== undefined) cache.delete(first);
      }
      return {
        ok: true,
        mode: "LOCAL_DETERMINISTIC",
        result,
        cacheHit: hit,
        verdict: "MECHANICALLY_VERIFIED",
        receipt,
        policyVersion,
      };
    } finally {
      active--;
    }
  }

  return {
    authenticate,
    run,
    health: () => ({ status: "ready" as const, ledgerSequence: chain.count }),
    metrics: (): HypercoreMetrics => ({ ...metrics, active, cacheEntries: cache.size }),
    policyVersion,
  };
}

export type Hypercore = ReturnType<typeof createHypercore>;
