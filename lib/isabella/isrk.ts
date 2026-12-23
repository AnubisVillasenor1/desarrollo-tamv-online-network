import crypto from "node:crypto";
import { mkdir, readFile, appendFile } from "node:fs/promises";
import path from "node:path";

export type IsrkState = "CONNECTED" | "DEGRADED" | "ISLAND" | "QUARANTINED" | "RECOVERY_PENDING";

export interface SovereignCapabilityLease {
  schema: "tamv.scl.v1";
  leaseId: string;
  runtimeId: string;
  federation: "F1"|"F2"|"F3"|"F4"|"F5"|"F6"|"F7";
  capabilities: string[];
  prohibitions?: string[];
  policyVersion: string;
  resourceLimits?: { maxCpuMs?: number; maxMemoryMb?: number };
  dataScope?: string[];
  issuedAt: string;
  expiresAt: string;
  offlineAllowed: boolean;
  signature: string; // hex HMAC-SHA256
}

export interface IsrkAuditEntry {
  seq: number;
  ts: string;
  runtimeId: string;
  state: IsrkState;
  action: string;
  decision: "ALLOW" | "DENY";
  reason: string;
  hash: string;
  prevHash: string;
}

const ROOT = process.cwd();
function isrkDir() { return path.resolve(process.env.ISRK_DATA_DIR || path.join(ROOT, "data", "isrk")); }
function auditFile() { return path.join(isrkDir(), "audit.jsonl"); }

function secret() { return process.env.ISRK_SCL_SECRET || process.env.HAAL_POLICY_KEY || ""; }
function sha(input: string) { return crypto.createHash("sha256").update(input).digest("hex"); }
function hmac(payload: string) { const s = secret(); return s ? crypto.createHmac("sha256", s).update(payload).digest("hex") : ""; }

export type SovereignCapabilityLeaseUnsigned = Omit<SovereignCapabilityLease, "signature">;

export function canonicalLease(lease: SovereignCapabilityLeaseUnsigned) {
  return JSON.stringify({
    schema: lease.schema,
    leaseId: lease.leaseId,
    runtimeId: lease.runtimeId,
    federation: lease.federation,
    capabilities: [...lease.capabilities].sort(),
    prohibitions: [...(lease.prohibitions || [])].sort(),
    policyVersion: lease.policyVersion,
    resourceLimits: lease.resourceLimits || {},
    dataScope: [...(lease.dataScope || [])].sort(),
    issuedAt: lease.issuedAt,
    expiresAt: lease.expiresAt,
    offlineAllowed: lease.offlineAllowed,
  });
}

export function signLease(lease: SovereignCapabilityLeaseUnsigned): string {
  return hmac(canonicalLease(lease));
}

export function verifyLeaseSignature(lease: SovereignCapabilityLease): { ok: boolean; reason: string } {
  const s = secret();
  if (!s) return { ok: false, reason: "missing_secret" };
  const expected = signLease(lease);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(lease.signature || "", "hex");
  if (a.length !== b.length || a.length === 0) return { ok: false, reason: "signature_invalid" };
  const ok = crypto.timingSafeEqual(a, b);
  return { ok, reason: ok ? "ok" : "signature_invalid" };
}

export function getIsrkState(): IsrkState {
  const forced = (process.env.ISRK_STATE || "").toUpperCase();
  const allowed: IsrkState[] = ["CONNECTED","DEGRADED","ISLAND","QUARANTINED","RECOVERY_PENDING"];
  if (allowed.includes(forced as IsrkState)) return forced as IsrkState;
  // Conservative default: if no explicit connected signal, degrade.
  return process.env.ISRK_COORDINATOR_REACHABLE === "true" ? "CONNECTED" : "DEGRADED";
}

export function evaluateLease(lease: SovereignCapabilityLease, requestedCapability: string, now = new Date()): { decision: "ALLOW"|"DENY"; reason: string; state: IsrkState } {
  const state = getIsrkState();
  if (state === "QUARANTINED") return { decision: "DENY", reason: "quarantined", state };
  if (state === "RECOVERY_PENDING" && requestedCapability !== "health.read") return { decision: "DENY", reason: "recovery_pending", state };
  const sig = verifyLeaseSignature(lease);
  if (!sig.ok) return { decision: "DENY", reason: sig.reason, state };
  const exp = Date.parse(lease.expiresAt);
  const iat = Date.parse(lease.issuedAt);
  if (!Number.isFinite(exp) || !Number.isFinite(iat)) return { decision: "DENY", reason: "invalid_lease_time", state };
  if (now.getTime() > exp) return { decision: "DENY", reason: "lease_expired", state };
  if (now.getTime() < iat - 60_000) return { decision: "DENY", reason: "lease_not_yet_valid", state };
  if (state === "ISLAND" && !lease.offlineAllowed) return { decision: "DENY", reason: "offline_not_allowed", state };
  if ((lease.prohibitions||[]).includes(requestedCapability)) return { decision: "DENY", reason: "capability_prohibited", state };
  if (!lease.capabilities.includes(requestedCapability)) return { decision: "DENY", reason: "capability_not_in_lease", state };
  // Never amplify privileges on disconnect.
  if ((state === "DEGRADED" || state === "ISLAND") && requestedCapability.startsWith("global.")) return { decision: "DENY", reason: "global_action_requires_connected", state };
  return { decision: "ALLOW", reason: "ok", state };
}

function isAuditEntry(value: unknown): value is IsrkAuditEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return Number.isSafeInteger(item.seq) && (item.seq as number) > 0
    && typeof item.ts === "string" && Number.isFinite(Date.parse(item.ts))
    && typeof item.runtimeId === "string" && item.runtimeId.length > 0
    && ["CONNECTED", "DEGRADED", "ISLAND", "QUARANTINED", "RECOVERY_PENDING"].includes(String(item.state))
    && typeof item.action === "string" && (item.decision === "ALLOW" || item.decision === "DENY")
    && typeof item.reason === "string" && typeof item.hash === "string"
    && typeof item.prevHash === "string";
}

function auditEntryHash(entry: Omit<IsrkAuditEntry, "hash">): string {
  // The field order is part of the persisted ledger format.
  return sha(JSON.stringify({
    seq: entry.seq,
    ts: entry.ts,
    prevHash: entry.prevHash,
    runtimeId: entry.runtimeId,
    state: entry.state,
    action: entry.action,
    decision: entry.decision,
    reason: entry.reason,
  }));
}

export function verifyIsrkAuditChain(raw: string): { ok: true; seq: number; hash: string } | { ok: false; line: number; reason: string } {
  const lines = raw.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === "") lines.pop();
  let seq = 0;
  let previousHash = "GENESIS";
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim()) return { ok: false, line: index + 1, reason: "empty_line" };
    let parsed: unknown;
    try { parsed = JSON.parse(line); } catch { return { ok: false, line: index + 1, reason: "invalid_json" }; }
    if (!isAuditEntry(parsed)) return { ok: false, line: index + 1, reason: "invalid_entry" };
    if (parsed.seq !== seq + 1) return { ok: false, line: index + 1, reason: "sequence_mismatch" };
    if (parsed.prevHash !== previousHash) return { ok: false, line: index + 1, reason: "previous_hash_mismatch" };
    const { hash, ...unsigned } = parsed;
    if (hash !== auditEntryHash(unsigned) && hash !== sha(JSON.stringify(unsigned))) return { ok: false, line: index + 1, reason: "entry_hash_mismatch" };
    seq = parsed.seq;
    previousHash = parsed.hash;
  }
  return { ok: true, seq, hash: previousHash };
}

async function readLastHash(): Promise<{ seq: number; hash: string }> {
  let raw: string;
  try {
    raw = await readFile(auditFile(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { seq: 0, hash: "GENESIS" };
    throw error;
  }
  const verified = verifyIsrkAuditChain(raw);
  if (!verified.ok) throw new Error(`ISRK audit chain integrity failure at line ${verified.line}: ${verified.reason}`);
  return { seq: verified.seq, hash: verified.hash };
}

let auditWriteQueue: Promise<void> = Promise.resolve();

export function appendIsrkAudit(entry: Omit<IsrkAuditEntry,"seq"|"hash"|"prevHash"|"ts">): Promise<IsrkAuditEntry> {
  const operation = auditWriteQueue.then(async () => {
    await mkdir(isrkDir(), { recursive: true });
    const prev = await readLastHash();
    const base = { seq: prev.seq + 1, ts: new Date().toISOString(), prevHash: prev.hash, ...entry };
    const hash = auditEntryHash(base);
    const full: IsrkAuditEntry = { ...base, hash };
    await appendFile(auditFile(), JSON.stringify(full) + "\n", { encoding: "utf8", flag: "a" });
    return full;
  });
  auditWriteQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

export function getIsrkStatus() {
  return {
    schema: "tamv.isrk.status.v1",
    runtimeId: process.env.ISRK_RUNTIME_ID || "isrk-local-01",
    federation: process.env.ISRK_FEDERATION || "F4",
    state: getIsrkState(),
    coordinatorReachable: process.env.ISRK_COORDINATOR_REACHABLE === "true",
    capabilities: [
      "service_identity","local_policy_verifier","capability_catalog","basic_cpu_executor",
      "authorized_local_storage","integrity_verifier","local_audit_log","recovery_mechanism",
      "resource_control","sync_interface","trust_state","isolation_protocol"
    ],
    implementation: "partial",
    note: "ISRK mínimo local (Etapa 1). No demuestra SSAC/L3/L4 ni despliegue distribuido.",
  };
}

