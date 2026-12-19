// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { randomBytes, randomUUID, type KeyObject } from "node:crypto";
import { sql } from "drizzle-orm";
import { buildAibomDocument, keyIdOf, signAibom, verifyAibom, type SignedAibom } from "../../lib/isabella/aibom-generator.ts";
import { rowsOf, type Db, type SqlRunner } from "../../lib/isabella/db-util.ts";
import {
  allocateReceipt, buildPolicyInput, decide, loadModel, reasonCodes, recordReceipt,
} from "../../lib/isabella/governance-service.ts";
import { sweepStaleFederations } from "../../lib/isabella/heartbeat.ts";
import { getPorts, type ModelRow, type TrainerPort } from "../../lib/isabella/ports.ts";
import { evaluatePolicy, signActorAssertion, type PolicyDecision } from "../../lib/isabella/policy-evaluator.ts";
import { extractSvpDigest, type RuntimeConfig } from "../../lib/isabella/runtime.ts";
import { EvaluatePayloadSchema, RetrainPayloadSchema, RollbackPayloadSchema } from "../../lib/isabella/schemas.ts";
import { evaluateSvpGateFailClosed } from "../../lib/isabella/svp-gate.ts";

export interface WorkerIdentity {
  readonly actorId: string;
  readonly privateKey: KeyObject;
  readonly publicKey: KeyObject;
}

export interface WorkerDeps {
  readonly db: Db;
  readonly cfg: RuntimeConfig;
  readonly identity: WorkerIdentity;
  readonly workerId: string;
  readonly leaseSeconds: number;
  readonly now: () => Date;
}

interface JobRow {
  id: string;
  job_type: "RETRAIN" | "EVALUATE" | "AIBOM_ISSUE" | "ROLLBACK";
  model_id: string | null;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
}

export class GovernanceDenied extends Error {
  readonly codes: readonly string[];
  constructor(codes: readonly string[]) {
    super(`DENEGADO: ${codes.join(",")}`);
    this.name = "GovernanceDenied";
    this.codes = codes;
  }
}

function ensureAllowed(decision: PolicyDecision): void {
  if (decision.allow !== 1) throw new GovernanceDenied(reasonCodes(decision));
}

export async function claimJob(db: SqlRunner, workerId: string, leaseSeconds: number): Promise<JobRow | null> {
  if (!Number.isFinite(leaseSeconds) || leaseSeconds <= 0) throw new RangeError("leaseSeconds inválido");
  await db.execute(sql`
    UPDATE isabella_ml_jobs SET status = 'DEAD', last_error = COALESCE(last_error, 'lease expirado con intentos agotados'), updated_at = now()
    WHERE status = 'LEASED' AND lease_expires_at < now() AND attempts >= max_attempts`);
  const r = rowsOf<JobRow>(await db.execute(sql`
    UPDATE isabella_ml_jobs SET status = 'LEASED', lease_owner = ${workerId},
      lease_expires_at = now() + make_interval(secs => ${leaseSeconds}::double precision),
      locked_at = now(), attempts = attempts + 1, updated_at = now()
    WHERE id = (
      SELECT id FROM isabella_ml_jobs
      WHERE attempts < max_attempts AND ((status = 'QUEUED' AND available_at <= now()) OR (status = 'LEASED' AND lease_expires_at < now()))
      ORDER BY priority, available_at FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING id, job_type, model_id, payload, attempts, max_attempts`));
  return r[0] ?? null;
}

async function succeed(db: SqlRunner, id: string, result: Record<string, unknown>): Promise<void> {
  await db.execute(sql`
    UPDATE isabella_ml_jobs SET status = 'SUCCEEDED', lease_owner = NULL, lease_expires_at = NULL, completed_at = now(), updated_at = now(),
      last_error = NULL, payload = jsonb_set(payload, '{result}', ${JSON.stringify(result)}::jsonb, true) WHERE id = ${id}`);
}

async function fail(db: SqlRunner, job: JobRow, err: unknown): Promise<void> {
  const msg = (err instanceof Error ? err.message : String(err)).slice(0, 2000);
  const backoff = Math.min(3600, 5 * 2 ** job.attempts);
  await db.execute(sql`
    UPDATE isabella_ml_jobs SET lease_owner = NULL, lease_expires_at = NULL, updated_at = now(), last_error = ${msg},
      status = CASE WHEN attempts >= max_attempts THEN 'DEAD' ELSE 'QUEUED' END,
      available_at = now() + make_interval(secs => ${backoff}::double precision) WHERE id = ${job.id}`);
}

function serviceAssertion(d: WorkerDeps, now: Date) {
  return signActorAssertion(
    {
      actorId: d.identity.actorId,
      audience: d.cfg.audience,
      issuedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 60_000).toISOString(),
      nonce: randomBytes(16).toString("hex"),
    },
    d.identity.privateKey,
    d.identity.publicKey,
  );
}

async function registerAibom(
  d: WorkerDeps, args: { model: ModelRow; signed: SignedAibom; baseModelForReceipt: ModelRow; insertModel: boolean },
): Promise<string> {
  const now = d.now();
  const verification = verifyAibom(args.signed, d.cfg.aibomTrusted, args.model.weights_sha256);
  const alloc = allocateReceipt();
  const { decision } = await decide({
    db: d.db, cfg: d.cfg, operation: "AIBOM_REGISTER", model: args.model, actorId: d.identity.actorId,
    assertion: serviceAssertion(d, now), now,
    overrides: {
      aibom: verification,
      svpPassed: verification.valid && extractSvpDigest(args.signed.document) !== null,
      msrTransactionId: alloc.msrTransactionId,
    },
  });
  if (decision.allow !== 1) {
    await recordReceipt(d.db, d.cfg, { id: alloc.id, modelId: args.baseModelForReceipt.id, operation: "AIBOM_REGISTER", decision });
    throw new GovernanceDenied(reasonCodes(decision));
  }
  await d.db.transaction(async (tx) => {
    if (args.insertModel) {
      await tx.execute(sql`
        INSERT INTO isabella_models (id, model_name, model_version, weights_sha256, status, is_active)
        VALUES (${args.model.id}, ${args.model.model_name}, ${args.model.model_version}, ${args.model.weights_sha256}, 'STAGING', FALSE)`);
    }
    await tx.execute(sql`
      INSERT INTO isabella_aibom_manifests (model_id, spdx_id, manifest_json, ed25519_signature, signed_payload_hash, signer_key_id, verified_at)
      VALUES (${args.model.id}, ${`urn:tamv:isabella:aibom:${args.model.model_name}:${args.model.model_version}`},
              ${JSON.stringify(args.signed.document)}::jsonb, ${args.signed.signature}, ${args.signed.canonicalSha256}, ${args.signed.signerKeyId}, now())`);
    await recordReceipt(tx, d.cfg, { id: alloc.id, modelId: args.model.id, operation: "AIBOM_REGISTER", decision });
  });
  return alloc.msrTransactionId;
}

async function handleRetrain(d: WorkerDeps, job: JobRow, trainer: TrainerPort): Promise<Record<string, unknown>> {
  const p = RetrainPayloadSchema.parse(job.payload);
  const base = await loadModel(d.db, p.modelId);
  if (!base) throw new Error("modelo base inexistente");
  const now = d.now();
  const gate = await buildPolicyInput({
    db: d.db,
    cfg: d.cfg,
    operation: "RETRAINING",
    model: base,
    actorId: d.identity.actorId,
    assertion: serviceAssertion(d, now),
    now,
  });
  const gateDecision = evaluatePolicy(gate);
  await recordReceipt(d.db, d.cfg, {
    id: allocateReceipt().id,
    modelId: base.id,
    operation: "RETRAINING",
    decision: gateDecision,
  });
  ensureAllowed(gateDecision);

  if (!d.cfg.aibomSigner) throw new Error("ISABELLA_AIBOM_PRIVATE_KEY_B64 requerida para emitir AIBOM");
  const out = await trainer.train({ baseModel: base, newVersion: p.newVersion, config: p.config });
  const svp = evaluateSvpGateFailClosed(out.bundle);
  if (!svp.passed || svp.bundleDigestSha256 === null) throw new GovernanceDenied(svp.findings.map((f) => f.code));

  const newModel: ModelRow = {
    id: randomUUID(),
    model_name: base.model_name,
    model_version: p.newVersion,
    weights_sha256: out.bundle.declaredWeightsSha256,
    status: "STAGING",
    is_active: false,
  };
  const doc = buildAibomDocument({
    modelName: newModel.model_name,
    modelVersion: newModel.model_version,
    weightsSha256: newModel.weights_sha256,
    architecture: out.architecture,
    license: out.license,
    domain: out.domain,
    hyperparameters: out.hyperparameters,
    datasets: out.datasets,
    createdBy: "TAMV Open Science Lab",
    createdAtIso: now.toISOString(),
    federationDomain: "F3_COMPUTE_INFRASTRUCTURE",
    nodeId: d.workerId,
    nonce: randomBytes(12).toString("hex"),
    msrTransactionId: null,
    svpBundleDigest: svp.bundleDigestSha256,
  });
  const signed = signAibom(doc, d.cfg.aibomSigner);
  const msr = await registerAibom(d, { model: newModel, signed, baseModelForReceipt: base, insertModel: true });
  return {
    newModelId: newModel.id,
    msrTransactionId: msr,
    svpBundleDigest: svp.bundleDigestSha256,
    signerKeyId: signed.signerKeyId,
  };
}

async function handleRollback(d: WorkerDeps, job: JobRow): Promise<Record<string, unknown>> {
  const p = RollbackPayloadSchema.parse(job.payload);
  if (p.fromModelId === p.toModelId) throw new Error("rollback requiere modelos distintos");
  const source = await loadModel(d.db, p.fromModelId);
  const target = await loadModel(d.db, p.toModelId);
  if (!source) throw new Error("modelo origen inexistente");
  if (!target) throw new Error("modelo destino inexistente");
  if (source.model_name !== target.model_name) throw new Error("rollback entre familias de modelo distintas");
  if (!source.is_active || source.status !== "PRODUCTION") throw new Error("el modelo origen no es la producción activa");
  if (target.status !== "DEPRECATED" || target.is_active) throw new Error("el destino de rollback debe ser un modelo retirado (DEPRECATED)");

  const now = d.now();
  const { decision, receipt } = await (async () => {
    const input = await buildPolicyInput({
      db: d.db,
      cfg: d.cfg,
      operation: "ROLLBACK",
      model: target,
      actorId: d.identity.actorId,
      assertion: serviceAssertion(d, now),
      now,
    });
    const dcs = evaluatePolicy(input);
    const alloc = allocateReceipt();
    const rc = await recordReceipt(d.db, d.cfg, {
      id: alloc.id,
      modelId: target.id,
      operation: "ROLLBACK",
      decision: dcs,
    });
    return { decision: dcs, receipt: rc };
  })();
  ensureAllowed(decision);
  await d.db.transaction(async (tx) => {
    const from = rowsOf<{ id: string }>(await tx.execute(sql`
      UPDATE isabella_models SET is_active = FALSE, status = 'DEPRECATED'
      WHERE id = ${p.fromModelId} AND is_active = TRUE AND status = 'PRODUCTION' RETURNING id`));
    if (from.length !== 1) throw new Error("el modelo origen cambió durante el rollback");
    const to = rowsOf<{ id: string }>(await tx.execute(sql`
      UPDATE isabella_models SET is_active = TRUE, status = 'PRODUCTION'
      WHERE id = ${p.toModelId} AND is_active = FALSE AND status = 'DEPRECATED' RETURNING id`));
    if (to.length !== 1) throw new Error("el modelo destino cambió durante el rollback");
  });
  return { rolledBackTo: p.toModelId, reason: p.reason, msrTransactionId: receipt.msrTransactionId };
}

async function handleEvaluate(d: WorkerDeps, job: JobRow, trainer: TrainerPort): Promise<Record<string, unknown>> {
  const p = EvaluatePayloadSchema.parse(job.payload);
  const model = await loadModel(d.db, p.modelId);
  if (!model) throw new Error("modelo inexistente");
  const now = d.now();
  const input = await buildPolicyInput({
    db: d.db,
    cfg: d.cfg,
    operation: "RETRAINING",
    model,
    actorId: d.identity.actorId,
    assertion: serviceAssertion(d, now),
    now,
  });
  const decision = evaluatePolicy(input);
  await recordReceipt(d.db, d.cfg, {
    id: allocateReceipt().id,
    modelId: model.id,
    operation: "RETRAINING",
    decision,
  });
  ensureAllowed(decision);
  return { ...(await trainer.evaluate({ model, config: p.config })) };
}

export async function runWorkerOnce(d: WorkerDeps): Promise<"IDLE" | "PROCESSED" | "FAILED"> {
  const job = await claimJob(d.db, d.workerId, d.leaseSeconds);
  if (!job) return "IDLE";
  try {
    const trainer = getPorts().trainer;
    let result: Record<string, unknown>;
    switch (job.job_type) {
      case "RETRAIN":
        if (!trainer) throw new Error("TrainerPort no registrado");
        result = await handleRetrain(d, job, trainer);
        break;
      case "EVALUATE":
        if (!trainer) throw new Error("TrainerPort no registrado");
        result = await handleEvaluate(d, job, trainer);
        break;
      case "ROLLBACK":
        result = await handleRollback(d, job);
        break;
      case "AIBOM_ISSUE":
        throw new Error("AIBOM_ISSUE se emite dentro de RETRAIN; use /aibom para registrar manifiestos externos");
    }
    await succeed(d.db, job.id, result);
    return "PROCESSED";
  } catch (e) {
    await fail(d.db, job, e);
    return "FAILED";
  }
}

export async function runWorkerLoop(d: WorkerDeps, signal: AbortSignal, idleMs = 2_000): Promise<void> {
  let lastSweep = 0;
  while (!signal.aborted) {
    const t = d.now().getTime();
    if (t - lastSweep > 15_000) {
      lastSweep = t;
      await sweepStaleFederations(d.db, d.now());
      await d.db.execute(sql`DELETE FROM isabella_replay_nonces WHERE seen_at < now() - interval '1 day'`);
    }
    const res = await runWorkerOnce(d);
    if (res === "IDLE") await new Promise((r) => setTimeout(r, idleMs));
  }
}

export { evaluatePolicy, recordReceipt };
export { keyIdOf };
