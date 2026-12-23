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

async function readLastHash(): Promise<{ seq: number; hash: string }> {
  try {
    const raw = await readFile(auditFile(), "utf8");
    const lines = raw.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length === 0) return { seq: 0, hash: "GENESIS" };
    const last = JSON.parse(lines[lines.length-1]) as IsrkAuditEntry;
    return { seq: last.seq || 0, hash: last.hash || "GENESIS" };
  } catch {
    return { seq: 0, hash: "GENESIS" };
  }
}

export async function appendIsrkAudit(entry: Omit<IsrkAuditEntry,"seq"|"hash"|"prevHash"|"ts">): Promise<IsrkAuditEntry> {
  await mkdir(isrkDir(), { recursive: true });
  const prev = await readLastHash();
  const base = { seq: prev.seq + 1, ts: new Date().toISOString(), prevHash: prev.hash, ...entry };
  const hash = sha(JSON.stringify(base));
  const full: IsrkAuditEntry = { ...base, hash };
  await appendFile(auditFile(), JSON.stringify(full) + "\n", "utf8");
  return full;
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

