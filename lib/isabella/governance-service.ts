// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { randomUUID, sign as edSign } from "node:crypto";
import { sql } from "drizzle-orm";
import {
  canonicalize, sha256Hex, verifyAibom, type AibomVerification, type JsonValue, type SignedAibom,
} from "./aibom-generator.ts";
import { rowsOf, type SqlRunner } from "./db-util.ts";
import type { DriftStatus } from "./drift-detector.ts";
import { getMeshStatus } from "./heartbeat.ts";
import type { ModelRow } from "./ports.ts";
import {
  evaluatePolicy, type Approval, type ActorAssertion, type Operation, type PolicyDecision, type PolicyInput,
} from "./policy-evaluator.ts";
import { extractSvpDigest, type RuntimeConfig } from "./runtime.ts";
import { auditText } from "./static-audit.ts";

export async function loadModel(db: SqlRunner, id: string): Promise<ModelRow | null> {
  const r = rowsOf<ModelRow>(await db.execute(sql`
    SELECT id, model_name, model_version, weights_sha256, status, is_active FROM isabella_models WHERE id = ${id}`));
  return r[0] ?? null;
}

interface ManifestRow {
  id: string;
  manifest_json: Record<string, unknown>;
  ed25519_signature: string;
  signed_payload_hash: string;
  signer_key_id: string;
}

export async function loadLatestManifest(db: SqlRunner, modelId: string): Promise<ManifestRow | null> {
  const r = rowsOf<ManifestRow>(await db.execute(sql`
    SELECT id, manifest_json, ed25519_signature, signed_payload_hash, signer_key_id
    FROM isabella_aibom_manifests WHERE model_id = ${modelId} ORDER BY created_at DESC LIMIT 1`));
  return r[0] ?? null;
}

export function manifestToSigned(m: ManifestRow): SignedAibom {
  return {
    document: m.manifest_json as SignedAibom["document"],
    canonicalSha256: m.signed_payload_hash,
    signature: m.ed25519_signature,
    signerKeyId: m.signer_key_id,
    algorithm: "Ed25519",
  };
}

export async function latestDriftStatus(db: SqlRunner, modelId: string): Promise<DriftStatus> {
  const r = rowsOf<{ status: DriftStatus }>(await db.execute(sql`
    SELECT status FROM isabella_drift_events WHERE model_id = ${modelId} ORDER BY created_at DESC LIMIT 1`));
  return r[0]?.status ?? "UNKNOWN";
}

export async function registrationMsrTx(db: SqlRunner, modelId: string): Promise<string | null> {
  const r = rowsOf<{ msr_transaction_id: string }>(await db.execute(sql`
    SELECT msr_transaction_id FROM isabella_cryptographic_receipts
    WHERE model_id = ${modelId} AND operation_type = 'AIBOM_REGISTER' AND crown_verdict = 'ALLOW'
    ORDER BY created_at DESC LIMIT 1`));
  return r[0]?.msr_transaction_id ?? null;
}

export async function consumeNonce(db: SqlRunner, scope: string, nonce: string): Promise<boolean> {
  const r = rowsOf<{ nonce: string }>(await db.execute(sql`
    INSERT INTO isabella_replay_nonces (scope, nonce) VALUES (${scope}, ${nonce})
    ON CONFLICT DO NOTHING RETURNING nonce`));
  return r.length === 1;
}

export interface BuildArgs {
  readonly db: SqlRunner;
  readonly cfg: RuntimeConfig;
  readonly operation: Operation;
  readonly model: ModelRow;
  readonly actorId: string;
  readonly assertion: ActorAssertion | null;
  readonly now: Date;
  readonly prompt?: string;
  readonly approvals?: readonly Approval[];
  readonly overrides?: Partial<Pick<PolicyInput, "aibom" | "svpPassed" | "staticAuditPassed" | "msrTransactionId" | "evaluation" | "driftStatus">>;
}

export async function buildPolicyInput(a: BuildArgs): Promise<PolicyInput> {
  const fresh = a.assertion ? await consumeNonce(a.db, `ACTOR:${a.assertion.actorId}`, a.assertion.nonce) : true;
  const manifestRow = await loadLatestManifest(a.db, a.model.id);
  let aibom: AibomVerification | null = null;
  let svpPassed = false;
  if (manifestRow) {
    const signed = manifestToSigned(manifestRow);
    aibom = verifyAibom(signed, a.cfg.aibomTrusted, a.model.weights_sha256);
    svpPassed = aibom.valid && extractSvpDigest(signed.document) !== null;
  }
  const mesh = await getMeshStatus(a.db, a.now);
  const base: PolicyInput = {
    operation: a.operation,
    now: a.now,
    actorId: a.actorId,
    assertion: a.assertion,
    expectedAudience: a.cfg.audience,
    nonceAlreadyUsed: !fresh,
    trustedActorKeys: a.cfg.actorTrusted,
    declaredCapabilities: [],
    grants: a.cfg.grants,
    approvals: a.approvals ?? [],
    model: {
      id: a.model.id,
      status: a.model.status,
      isActive: a.model.is_active,
      weightsSha256: a.model.weights_sha256,
    },
    federatedExecutionEnabled: a.cfg.federatedExecution,
    prohibitedOperations: a.cfg.prohibited,
    aibom,
    msrTransactionId: await registrationMsrTx(a.db, a.model.id),
    evaluation: null,
    svpPassed,
    staticAuditPassed: a.prompt === undefined ? true : auditText(a.prompt).passed,
    driftStatus: await latestDriftStatus(a.db, a.model.id),
    heartbeat: { operational: mesh.operational, lastVerifiedAt: mesh.oldestVerifiedAt },
  };
  return { ...base, ...(a.overrides ?? {}) };
}

export function allocateReceipt(): { id: string; msrTransactionId: string } {
  const id = randomUUID();
  return { id, msrTransactionId: `msr-v2:${id}` };
}

export interface ReceiptPayload {
  readonly id: string;
  readonly modelId: string;
  readonly operation: Operation;
  readonly verdict: "ALLOW" | "DENY";
  readonly factors: Readonly<Record<string, { value: number; reasons: readonly string[] }>>;
  readonly evaluatedAt: string;
}

export function buildReceiptPayload(
  id: string,
  modelId: string,
  operation: Operation,
  d: PolicyDecision,
): ReceiptPayload {
  const factors: Record<string, { value: number; reasons: readonly string[] }> = {};
  for (const [k, v] of Object.entries(d.factors)) factors[k] = { value: v.value, reasons: [...v.reasons] };
  return { id, modelId, operation, verdict: d.verdict, factors, evaluatedAt: d.evaluatedAt };
}

export function hashAndSignReceipt(
  p: ReceiptPayload,
  cfg: Pick<RuntimeConfig, "msrSigner">,
): { receiptHash: string; signature: string } {
  const bytes = Buffer.from(canonicalize(p as unknown as JsonValue), "utf8");
  return { receiptHash: sha256Hex(bytes), signature: edSign(null, bytes, cfg.msrSigner).toString("base64") };
}

export async function recordReceipt(
  db: SqlRunner,
  cfg: Pick<RuntimeConfig, "msrSigner">,
  args: { id: string; modelId: string; operation: Operation; decision: PolicyDecision },
): Promise<{ id: string; msrTransactionId: string; receiptHash: string }> {
  const payload = buildReceiptPayload(args.id, args.modelId, args.operation, args.decision);
  const { receiptHash, signature } = hashAndSignReceipt(payload, cfg);
  const msr = `msr-v2:${args.id}`;
  await db.execute(sql`
    INSERT INTO isabella_cryptographic_receipts
      (id, model_id, operation_type, crown_verdict, allow_equation_passed, allow_factors, msr_transaction_id, receipt_hash, receipt_signature)
    VALUES (${args.id}, ${args.modelId}, ${args.operation}, ${args.decision.verdict}, ${args.decision.allow === 1},
            ${JSON.stringify(payload.factors)}::jsonb, ${msr}, ${receiptHash}, ${signature})`);
  return { id: args.id, msrTransactionId: msr, receiptHash };
}

export function reasonCodes(d: PolicyDecision): string[] {
  return Object.values(d.factors).flatMap((f) => [...f.reasons]);
}

export async function decide(args: BuildArgs): Promise<{ input: PolicyInput; decision: PolicyDecision }> {
  const input = await buildPolicyInput(args);
  return { input, decision: evaluatePolicy(input) };
}

export async function authorize(
  args: BuildArgs & { receiptId?: string; receiptModelId?: string; receiptOperation?: Operation },
): Promise<{ decision: PolicyDecision; receipt: { id: string; msrTransactionId: string; receiptHash: string } }> {
  const { decision } = await decide(args);
  const id = args.receiptId ?? allocateReceipt().id;
  const receipt = await recordReceipt(args.db, args.cfg, {
    id, modelId: args.receiptModelId ?? args.model.id, operation: args.receiptOperation ?? args.operation, decision,
  });
  return { decision, receipt };
}
