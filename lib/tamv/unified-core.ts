import { createHash } from "node:crypto";

export type AccountabilityTier = "STRICT_HUMAN" | "SHARED" | "DISTRIBUTED_AGENT";
export interface HAIGConfig { readonly decisionAuthority: number; readonly processAutonomy: number; readonly accountabilityTier: AccountabilityTier; }
export interface SVPInput { readonly identityValid: boolean; readonly authorityLevel: number; readonly requiredAuthority: number; readonly policyApproved: boolean; readonly evidenceValid: boolean; readonly safetyAuditPassed: boolean; readonly haig: HAIGConfig; }
export interface SVPResult { readonly allowed: boolean; readonly factors: Readonly<Record<"IDENTITY" | "AUTHORITY" | "POLICY" | "EVIDENCE" | "SAFETY", 0 | 1>>; readonly reason: string; readonly traceHash: string; }
const bit = (v: boolean): 0 | 1 => v ? 1 : 0;
const unit = (v: number): boolean => Number.isFinite(v) && v >= 0 && v <= 1;

/** Deterministic decision gate. The repository AST auditor must run before this gate. */
export function evaluateSVP(input: SVPInput): SVPResult {
  const haigValid = unit(input.haig.decisionAuthority) && unit(input.haig.processAutonomy) && (input.haig.accountabilityTier !== "STRICT_HUMAN" || input.haig.decisionAuthority <= 0.3);
  const factors = {
    IDENTITY: bit(input.identityValid),
    AUTHORITY: bit(Number.isFinite(input.authorityLevel) && Number.isFinite(input.requiredAuthority) && input.authorityLevel >= input.requiredAuthority),
    POLICY: bit(input.policyApproved && haigValid), EVIDENCE: bit(input.evidenceValid), SAFETY: bit(input.safetyAuditPassed),
  } as const;
  const allowed = Object.values(factors).every(v => v === 1);
  const reason = allowed ? "SVP_ALLOW" : !haigValid ? "HAIG_POLICY_VIOLATION" : `SVP_DENY:${Object.entries(factors).filter(([,v]) => v===0).map(([k])=>k).join(",")}`;
  const traceHash = createHash("sha256").update(JSON.stringify({ factors, haig: input.haig, reason }), "utf8").digest("hex");
  return { allowed, factors, reason, traceHash };
}

export interface HLC { readonly physicalTime: number; readonly logicalTime: number; }
/** Monotonic HLC even when wall-clock time moves backwards. */
export class HybridLogicalClock {
  private physicalTime = 0; private logicalTime = 0;
  public tick(now = Date.now()): HLC {
    if (!Number.isSafeInteger(now) || now < 0) throw new RangeError("Invalid HLC physical time");
    if (now > this.physicalTime) { this.physicalTime = now; this.logicalTime = 0; }
    else { if (this.logicalTime >= 0x7fffffff) throw new RangeError("HLC logical counter exhausted"); this.logicalTime += 1; }
    return { physicalTime: this.physicalTime, logicalTime: this.logicalTime };
  }
  public observe(remote: HLC, now = Date.now()): HLC {
    if (![remote.physicalTime, remote.logicalTime, now].every(Number.isSafeInteger) || remote.physicalTime < 0 || remote.logicalTime < 0 || now < 0) throw new RangeError("Invalid HLC input");
    const max = Math.max(now, this.physicalTime, remote.physicalTime);
    if (max === this.physicalTime && max === remote.physicalTime) this.logicalTime = Math.max(this.logicalTime, remote.logicalTime) + 1;
    else if (max === this.physicalTime) this.logicalTime += 1;
    else if (max === remote.physicalTime) this.logicalTime = remote.logicalTime + 1;
    else this.logicalTime = 0;
    if (this.logicalTime > 0x7fffffff) throw new RangeError("HLC logical counter exhausted");
    this.physicalTime = max; return { physicalTime: max, logicalTime: this.logicalTime };
  }
}

/** Caller-supplied training mask makes loss evaluation reproducible; no hidden RNG. */
export function calculateDualLoss(lossLLM: number, lossJEPA: number, lambdaWeight: number, jepaActive: boolean): { totalLoss: number; jepaSkipped: boolean } {
  if (![lossLLM, lossJEPA, lambdaWeight].every(Number.isFinite) || lossLLM < 0 || lossJEPA < 0 || lambdaWeight < 0) throw new RangeError("Loss values must be finite and non-negative");
  return { totalLoss: lossLLM + (jepaActive ? lambdaWeight * lossJEPA : 0), jepaSkipped: !jepaActive };
}

/** Mean cosine score for paired vectors; explicitly not a Procrustes/SVD transform. */
export function computeMeanCosineSimilarity(anchor: readonly (readonly number[])[], target: readonly (readonly number[])[]): number {
  if (!anchor.length || anchor.length !== target.length) throw new RangeError("Embedding batches must be non-empty and equal in size");
  let total = 0;
  for (let i=0; i<anchor.length; i++) {
    const a=anchor[i], b=target[i]; if (!a.length || a.length !== b.length) throw new RangeError(`Embedding dimension mismatch at row ${i}`);
    let dot=0, na=0, nb=0;
    for (let j=0; j<a.length; j++) { if (!Number.isFinite(a[j]) || !Number.isFinite(b[j])) throw new RangeError("Embedding values must be finite"); dot+=a[j]*b[j]; na+=a[j]*a[j]; nb+=b[j]*b[j]; }
    if (!na || !nb) throw new RangeError("Zero-norm embeddings cannot be compared"); total += dot / Math.sqrt(na*nb);
  }
  return total / anchor.length;
}

export type PayloadDecision = { readonly accepted: true; readonly signingLayer: "EDGE" | "FEDERATION"; readonly reason: string } | { readonly accepted: false; readonly signingLayer: "NONE"; readonly reason: string };
/** Transport sizing policy; does not claim a signature fits a given radio protocol. */
export function validateSignatureTransport(algorithm: string, signatureSizeBytes: number, edgeFrameLimitBytes=64, allowFragmentation=false): PayloadDecision {
  if (!algorithm.trim() || !Number.isSafeInteger(signatureSizeBytes) || signatureSizeBytes<=0 || !Number.isSafeInteger(edgeFrameLimitBytes) || edgeFrameLimitBytes<=0) return { accepted:false, signingLayer:"NONE", reason:"Invalid transport parameters" };
  if (signatureSizeBytes<=edgeFrameLimitBytes) return { accepted:true, signingLayer:"EDGE", reason:"Signature fits configured edge frame" };
  if (allowFragmentation) return { accepted:true, signingLayer:"FEDERATION", reason:"Oversized signature requires fragmentation or federation-layer transport" };
  return { accepted:false, signingLayer:"NONE", reason:`${algorithm} signature (${signatureSizeBytes} bytes) exceeds ${edgeFrameLimitBytes}-byte frame` };
}
