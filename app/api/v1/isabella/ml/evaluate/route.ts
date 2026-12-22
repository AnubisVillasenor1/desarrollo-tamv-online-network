import { z } from "zod";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import { evaluateBinaryClassifier, type NativeMLModel } from "@/lib/isabella/native-ml";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { hashMLValue, appendMLReceipt } from "@/lib/isabella/mlops-store";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  modelId: z.string().uuid(),
  X: z.array(z.array(z.number().finite()).min(1).max(64)).min(2).max(2_000),
  y: z.array(z.union([z.literal(0), z.literal(1)])).min(2).max(2_000),
}).strict();

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "isabella-ml-evaluate", limit: 12, windowMs: 60_000 });
  if (limited) return limited;
  const auth = authorizeMLRequest(request, "ISABELLA_ML_REVIEW_TOKEN");
  if (auth === "not_configured") return mlJson(503, { error: "ML_REVIEW_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });
  const body = await readMLJson(request, 1_000_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "ML_EVALUATION_INPUT_INVALID" });
  if (parsed.data.X.length !== parsed.data.y.length) return mlJson(422, { error: "ML_EVALUATION_LABEL_COUNT_MISMATCH" });

  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT m.id, m.status, m.weights_sha256, n.model_artifact, n.model_hash
       FROM public.isabella_models m
       JOIN public.isabella_ml_models n ON n.model_id = m.native_model_id
       WHERE m.id = $1 AND n.status = 'APPROVED'
       FOR SHARE OF m, n`,
      [parsed.data.modelId],
    );
    if (found.rowCount !== 1) {
      await client.query("ROLLBACK");
      return mlJson(404, { error: "APPROVED_REGISTERED_MODEL_NOT_FOUND" });
    }
    const row = found.rows[0];
    if (String(row.weights_sha256).trim() !== String(row.model_hash).trim()) {
      await client.query("ROLLBACK");
      return mlJson(422, { error: "GOVERNED_MODEL_HASH_MISMATCH" });
    }
    const model = row.model_artifact as NativeMLModel;
    const metrics = evaluateBinaryClassifier(model, parsed.data.X, parsed.data.y);
    const manifest = await client.query(
      "SELECT id FROM public.isabella_aibom_manifests WHERE model_id = $1 AND verified_at IS NOT NULL ORDER BY created_at DESC LIMIT 1",
      [parsed.data.modelId],
    );
    const receipt = await appendMLReceipt(client, {
      receiptType: "EVALUATION",
      modelId: parsed.data.modelId,
      aibomManifestId: manifest.rows[0]?.id ?? null,
      inputHash: hashMLValue({ X: parsed.data.X, y: parsed.data.y, modelId: parsed.data.modelId }),
      outputHash: hashMLValue(metrics),
      policyDecision: { action: "MODEL_EVALUATION", decision: "ALLOW", modelStatus: row.status, sampleCount: parsed.data.X.length },
      heptaQuorumValid: false,
    });
    await client.query("COMMIT");
    return mlJson(200, { modelId: parsed.data.modelId, modelHash: String(row.model_hash).trim(), metrics, receiptHash: receipt.receiptHash });
  } catch (error) {
    try { if (client) await client.query("ROLLBACK"); } catch { /* best effort */ }
    const code = error instanceof Error ? error.message : "";
    if (["MODEL_NOT_APPROVED", "MODEL_HASH_MISMATCH", "DATASET_ROWS_INVALID", "FEATURES_INVALID", "FEATURE_SCHEMA_MISMATCH"].includes(code)) {
      return mlJson(422, { error: code });
    }
    return mlJson(503, { error: code === "ML_RECEIPT_SIGNER_NOT_CONFIGURED" ? code : "ML_EVALUATION_UNAVAILABLE" });
  } finally {
    client?.release();
  }
}
