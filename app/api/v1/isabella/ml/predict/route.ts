import { z } from "zod";
import { pool } from "@/lib/db";
import { predictBinaryClassifier, type NativeMLModel } from "@/lib/isabella/native-ml";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  modelId: z.string().uuid(),
  X: z.array(z.array(z.number().finite()).min(1).max(64)).min(1).max(2_000),
});

export async function POST(request: Request) {
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-ml-inference",
    limit: 60,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return rateLimitResponse;
  const auth = authorizeMLRequest(request, "ISABELLA_ML_INFERENCE_TOKEN");
  if (auth === "not_configured") return mlJson(503, { error: "ML_INFERENCE_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });
  const body = await readMLJson(request, 1_000_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "ML_PREDICTION_INPUT_INVALID" });
  try {
    const governed = await pool.query(
      "SELECT m.id,m.native_model_id,m.status,m.is_active,m.weights_sha256,EXISTS(SELECT 1 FROM public.isabella_aibom_manifests a WHERE a.model_id=m.id AND a.verified_at IS NOT NULL) AS aibom_verified FROM public.isabella_models m WHERE m.id=$1",
      [parsed.data.modelId],
    );
    if (governed.rowCount !== 1 || governed.rows[0].status !== "PRODUCTION" || governed.rows[0].is_active !== true || governed.rows[0].aibom_verified !== true) {
      return mlJson(403, { error: "GOVERNED_PRODUCTION_MODEL_REQUIRED" });
    }
    const found = await pool.query(
      "SELECT model_artifact,model_hash FROM public.isabella_ml_models WHERE model_id=$1 AND status='APPROVED'",
      [governed.rows[0].native_model_id],
    );
    if (found.rowCount !== 1) return mlJson(404, { error: "APPROVED_MODEL_NOT_FOUND" });
    const model = found.rows[0].model_artifact as NativeMLModel;
    if (String(found.rows[0].model_hash).trim() !== String(governed.rows[0].weights_sha256).trim()) {
      return mlJson(422, { error: "GOVERNED_MODEL_HASH_MISMATCH" });
    }
    const predictions = predictBinaryClassifier(model, parsed.data.X);
    const { appendMLReceipt } = await import("@/lib/isabella/mlops-store");
    const { sha256Canonical } = await import("@/lib/isabella/mlops-crypto");
    const client = await pool.connect();
    let receiptHash: string;
    try {
      await client.query("BEGIN");
      const manifest = await client.query("SELECT id FROM public.isabella_aibom_manifests WHERE model_id=$1 AND verified_at IS NOT NULL ORDER BY created_at DESC LIMIT 1",[parsed.data.modelId]);
      const receipt = await appendMLReceipt(client, {
        receiptType: "INFERENCE", modelId: parsed.data.modelId, aibomManifestId: manifest.rows[0]?.id ?? null,
        inputHash: sha256Canonical({ modelId: parsed.data.modelId, X: parsed.data.X }),
        outputHash: sha256Canonical(predictions),
        policyDecision: { action: "INFERENCE", decision: "ALLOW", modelStatus: "PRODUCTION", modelHash: model.modelHash },
        heptaQuorumValid: false,
      });
      receiptHash = receipt.receiptHash;
      await client.query("COMMIT");
    } catch {
      try { await client.query("ROLLBACK"); } catch { /* best effort */ }
      return mlJson(503, { error: "ML_INFERENCE_RECEIPT_UNAVAILABLE" });
    } finally { client.release(); }
    return mlJson(200, { modelId: model.modelId, modelHash: model.modelHash, predictions, receiptHash });
  } catch (error) {
    if (error instanceof Error && "code" in error && typeof error.code === "string" &&
        ["MODEL_SCHEMA_INVALID", "MODEL_PARAMETERS_INVALID", "MODEL_HASH_MISMATCH", "MODEL_NOT_APPROVED", "DATASET_ROWS_INVALID", "FEATURES_INVALID", "FEATURE_SCHEMA_MISMATCH"].includes(error.code)) {
      return mlJson(422, { error: error.code });
    }
    return mlJson(503, { error: "ML_INFERENCE_UNAVAILABLE" });
  }
}
