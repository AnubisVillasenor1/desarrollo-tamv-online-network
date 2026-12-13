import { z } from "zod";
import { pool } from "@/lib/db";
import { predictBinaryClassifier, type NativeMLModel } from "@/lib/isabella/native-ml";
import { authorizeMLRequest, mlJson, readMLJson } from "@/lib/isabella/ml-http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  modelId: z.string().min(3).max(180),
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
    const found = await pool.query(
      "SELECT model_artifact FROM public.isabella_ml_models WHERE model_id = $1 AND status = 'APPROVED'",
      [parsed.data.modelId],
    );
    if (found.rowCount !== 1) return mlJson(404, { error: "APPROVED_MODEL_NOT_FOUND" });
    const model = found.rows[0].model_artifact as NativeMLModel;
    const predictions = predictBinaryClassifier(model, parsed.data.X);
    return mlJson(200, { modelId: model.modelId, modelHash: model.modelHash, predictions });
  } catch (error) {
    if (error instanceof Error && "code" in error && typeof error.code === "string" &&
        ["MODEL_SCHEMA_INVALID", "MODEL_PARAMETERS_INVALID", "MODEL_HASH_MISMATCH", "MODEL_NOT_APPROVED", "DATASET_ROWS_INVALID", "FEATURES_INVALID", "FEATURE_SCHEMA_MISMATCH"].includes(error.code)) {
      return mlJson(422, { error: error.code });
    }
    return mlJson(503, { error: "ML_INFERENCE_UNAVAILABLE" });
  }
}
