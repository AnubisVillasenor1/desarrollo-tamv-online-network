import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { predictBinaryClassifier, type NativeMLModel } from "@/lib/isabella/native-ml";
import { authorizeMLRequest, mlJson as mlJsonBase, readMLJson } from "@/lib/isabella/ml-http";
import { evaluateMLOpsPolicy, inspectMLOpsOperationalSafety } from "@/lib/isabella/mlops-policy";
import { sha256Canonical } from "@/lib/isabella/mlops-crypto";
import { appendMLReceipt } from "@/lib/isabella/mlops-store";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  modelId: z.string().uuid(),
  X: z.array(z.array(z.number().finite()).min(1).max(64)).min(1).max(2_000),
}).strict();

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const mlJson = (status: number, body: Record<string, unknown>) =>
    mlJsonBase(status, body, requestId, elapsedMs(started));
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-ml-inference",
    limit: 60,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return withContractHeaders(rateLimitResponse, requestId, elapsedMs(started));
  const auth = authorizeMLRequest(request, "ISABELLA_ML_INFERENCE_TOKEN");
  if (auth === "not_configured") return mlJson(503, { error: "ML_INFERENCE_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });
  const body = await readMLJson(request, 1_000_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "ML_PREDICTION_INPUT_INVALID" });

  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const governed = await client.query(
      "SELECT m.id,m.native_model_id,m.status,m.is_active,m.weights_sha256,EXISTS(SELECT 1 FROM public.isabella_aibom_manifests a WHERE a.model_id=m.id AND a.verified_at IS NOT NULL) AS aibom_verified FROM public.isabella_models m WHERE m.id=$1 FOR SHARE",
      [parsed.data.modelId],
    );
    if (governed.rowCount !== 1 || governed.rows[0].status !== "PRODUCTION" ||
        governed.rows[0].is_active !== true || governed.rows[0].aibom_verified !== true ||
        typeof governed.rows[0].native_model_id !== "string" || !governed.rows[0].native_model_id) {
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
    const verdict = evaluateMLOpsPolicy({
      identityVerified: true,
      authorityGranted: true,
      policyCompliant: governed.rows[0].status === "PRODUCTION" && governed.rows[0].is_active === true,
      evidenceValidated: governed.rows[0].aibom_verified === true &&
        String(found.rows[0].model_hash).trim() === String(governed.rows[0].weights_sha256).trim(),
      safetyPassed: safety.allowed,
      safetyReasons: safety.reasons,
    });
    if (!verdict.allowed) {
      await client.query("ROLLBACK");
      return mlJson(503, { error: "ML_OPERATIONAL_SAFETY_BLOCKED", verdict, safety });
    }

    const model = found.rows[0].model_artifact as NativeMLModel;
    const predictions = predictBinaryClassifier(model, parsed.data.X);
    const manifest = await client.query(
      "SELECT id FROM public.isabella_aibom_manifests WHERE model_id=$1 AND verified_at IS NOT NULL ORDER BY created_at DESC LIMIT 1",
      [parsed.data.modelId],
    );
    const receipt = await appendMLReceipt(client, {
      receiptType: "INFERENCE",
      modelId: parsed.data.modelId,
      aibomManifestId: manifest.rows[0]?.id ?? null,
      inputHash: sha256Canonical({ modelId: parsed.data.modelId, X: parsed.data.X }),
      outputHash: sha256Canonical(predictions),
      policyDecision: { action: "NATIVE_ML_INFERENCE", decision: "ALLOW", policy: verdict, safety: {
        heartbeatFresh: safety.heartbeatFresh, driftSafe: safety.driftSafe, staticAuditVerified: safety.staticAuditVerified,
      } },
      heptaQuorumValid: false,
    });
    await client.query("COMMIT");
    return mlJson(200, { modelId: parsed.data.modelId, nativeModelId: model.modelId, modelHash: model.modelHash, predictions, receiptHash: receipt.receiptHash, policy: verdict });
  } catch (error) {
    try { if (client) await client.query("ROLLBACK"); } catch { /* best effort */ }
    const code = error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : "";
    if (["MODEL_NOT_APPROVED", "MODEL_HASH_MISMATCH", "DATASET_ROWS_INVALID", "FEATURES_INVALID", "FEATURE_SCHEMA_MISMATCH", "MODEL_SCHEMA_INVALID", "MODEL_PARAMETERS_INVALID"].includes(code)) {
      return mlJson(422, { error: code });
    }
    return mlJson(503, { error: error instanceof Error && error.message === "ML_RECEIPT_SIGNER_NOT_CONFIGURED" ? error.message : "ML_INFERENCE_UNAVAILABLE" });
  } finally {
    client?.release();
  }
}
