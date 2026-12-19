import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { PolicyEvaluator } from "@/lib/isabella/policy-evaluator";
import { SVPGate } from "@/lib/isabella/svp-execution-gate";
import { inspectMLOpsOperationalSafety } from "@/lib/isabella/mlops-policy";
import { predictBinaryClassifier, type NativeMLModel } from "@/lib/isabella/native-ml";
import { canonicalJson, sha256Canonical, verifyEd25519Signature } from "@/lib/isabella/mlops-crypto";
import { appendMLReceipt } from "@/lib/isabella/mlops-store";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  modelId: z.string().uuid(),
  prompt: z.string().min(1).max(20_000),
  actorId: z.string().trim().min(3).max(128),
  signatureBase64: z.string().min(1).max(256),
  features: z.array(z.array(z.number().finite()).min(1).max(64)).min(1).max(2_000).optional(),
  aibomVerified: z.boolean().optional(),
  heartbeatAgeSeconds: z.number().optional(),
  psiScore: z.number().optional(),
}).strict();

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "isabella-msr-v2-inference", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const auth = authorizeMLRequest(request, "ISABELLA_ML_INFERENCE_TOKEN");
  if (auth === "not_configured") return mlJson(503, { error: "ML_INFERENCE_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });
  const body = await readMLJson(request, 1_000_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "MSR_ISABELLA_INPUT_INVALID" });

  const actorPublicKeyHex = process.env.ISABELLA_ML_ACTOR_PUBLIC_KEY_HEX?.trim() ?? "";
  if (!/^[a-f0-9]{64}$/.test(actorPublicKeyHex)) return mlJson(503, { error: "ML_ACTOR_TRUST_KEY_NOT_CONFIGURED" });
  const signedPayload = canonicalJson({
    schema: "tamv.isabella.msr-inference.v1",
    modelId: parsed.data.modelId,
    prompt: parsed.data.prompt,
    actorId: parsed.data.actorId,
  });
  if (!verifyEd25519Signature(signedPayload, parsed.data.signatureBase64, actorPublicKeyHex)) {
    return mlJson(401, { error: "ACTOR_SIGNATURE_INVALID" });
  }

  const svp = SVPGate.validateExecution({
    airGapVerified: true,
    memoryLimitMb: 2048,
    allocatedMemoryMb: 512,
    promptOrPayload: parsed.data.prompt,
  });

  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const governed = await client.query(
      "SELECT m.id,m.native_model_id,m.status,m.is_active,m.weights_sha256,EXISTS(SELECT 1 FROM public.isabella_aibom_manifests a WHERE a.model_id=m.id AND a.verified_at IS NOT NULL) AS aibom_verified FROM public.isabella_models m WHERE m.id=$1 FOR SHARE",
      [parsed.data.modelId],
    );
    if (
      governed.rowCount !== 1 ||
      governed.rows[0].status !== "PRODUCTION" ||
      governed.rows[0].is_active !== true ||
      governed.rows[0].aibom_verified !== true ||
      typeof governed.rows[0].native_model_id !== "string" ||
      !governed.rows[0].native_model_id
    ) {
      await client.query("ROLLBACK");
      return mlJson(403, { error: "GOVERNED_PRODUCTION_MODEL_REQUIRED" });
    }
    const found = await client.query(
      "SELECT model_artifact,model_hash FROM public.isabella_ml_models WHERE model_id = $1 AND status = 'APPROVED' FOR SHARE",
      [governed.rows[0].native_model_id],
    );
    if (found.rowCount !== 1) {
      await client.query("ROLLBACK");
      return mlJson(404, { error: "APPROVED_NATIVE_MODEL_NOT_FOUND" });
    }
    if (String(found.rows[0].model_hash).trim() !== String(governed.rows[0].weights_sha256).trim()) {
      await client.query("ROLLBACK");
      return mlJson(422, { error: "GOVERNED_MODEL_HASH_MISMATCH" });
    }

    const safety = await inspectMLOpsOperationalSafety(client, parsed.data.modelId);
    const verdict = PolicyEvaluator.evaluate({
      identityVerified: true,
      authorityGranted: true,
      policyCompliant: governed.rows[0].status === "PRODUCTION" && governed.rows[0].is_active === true,
      evidenceValidated:
        governed.rows[0].aibom_verified === true &&
        String(found.rows[0].model_hash).trim() === String(governed.rows[0].weights_sha256).trim(),
      safetyPassed: svp.approved && safety.allowed,
      heartbeatAgeSeconds: safety.heartbeatFresh ? 0 : PolicyEvaluator.HEARTBEAT_MAX_AGE_SECONDS + 1,
      psiScore: safety.drift.psiMax ?? 1,
    });
    if (!verdict.allow) {
      await client.query("ROLLBACK");
      return mlJson(403, {
        status: "FAIL_CLOSED_REJECTED",
        verdict,
        svp,
        safety: {
          heartbeatFresh: safety.heartbeatFresh,
          driftSafe: safety.driftSafe,
          staticAuditVerified: safety.staticAuditVerified,
          reasons: safety.reasons,
        },
        fallback: "Fallback Extractivo Local Activo",
      });
    }

    const model = found.rows[0].model_artifact as NativeMLModel;
    const predictions = parsed.data.features ? predictBinaryClassifier(model, parsed.data.features) : null;
    const manifest = await client.query(
      "SELECT id FROM public.isabella_aibom_manifests WHERE model_id=$1 AND verified_at IS NOT NULL ORDER BY created_at DESC LIMIT 1",
      [parsed.data.modelId],
    );
    const receipt = await appendMLReceipt(client, {
      receiptType: "INFERENCE",
      modelId: parsed.data.modelId,
      aibomManifestId: manifest.rows[0]?.id ?? null,
      inputHash: sha256Canonical({
        modelId: parsed.data.modelId,
        prompt: parsed.data.prompt,
        actorId: parsed.data.actorId,
        features: parsed.data.features ?? null,
      }),
      outputHash: sha256Canonical({ predictions, verdict }),
      policyDecision: {
        action: "MSR_V2_GOVERNED_INFERENCE",
        decision: "ALLOW",
        verdict,
        svp,
        safety: {
          heartbeatFresh: safety.heartbeatFresh,
          driftSafe: safety.driftSafe,
          staticAuditVerified: safety.staticAuditVerified,
        },
      },
      heptaQuorumValid: false,
    });
    await client.query("COMMIT");
    return mlJson(200, {
      status: "SUCCESS",
      verdict,
      svp,
      output: predictions ? "Inferencia Soberana Ejecutada" : "Inferencia Soberana Autorizada",
      predictions,
      receiptHash: receipt.receiptHash,
    });
  } catch (error) {
    try {
      if (client) await client.query("ROLLBACK");
    } catch {
      /* best effort */
    }
    const code = error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : "";
    if (
      [
        "MODEL_NOT_APPROVED",
        "MODEL_HASH_MISMATCH",
        "DATASET_ROWS_INVALID",
        "FEATURES_INVALID",
        "FEATURE_SCHEMA_MISMATCH",
        "MODEL_SCHEMA_INVALID",
        "MODEL_PARAMETERS_INVALID",
      ].includes(code)
    ) {
      return mlJson(422, { error: code });
    }
    return mlJson(503, {
      error:
        error instanceof Error && error.message === "ML_RECEIPT_SIGNER_NOT_CONFIGURED"
          ? error.message
          : "MSR_ISABELLA_UNAVAILABLE",
    });
  } finally {
    client?.release();
  }
}
