import { z } from "zod";
import { pool } from "@/lib/db";
import { hashNativeMLDataset, trainBinaryClassifier } from "@/lib/isabella/native-ml";
import { authorizeMLRequest, mlJson as mlJsonBase, readMLJson } from "@/lib/isabella/ml-http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const schema = z.object({
  territoryId: z.string().min(3).max(128).regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]+$/),
  datasetId: z.string().min(3).max(128).regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]+$/),
  consentRef: z.string().min(3).max(256),
  featureNames: z.array(z.string().min(1).max(128)).min(1).max(32),
  X: z.array(z.array(z.number().finite()).min(1).max(32)).min(10).max(1_000),
  y: z.array(z.union([z.literal(0), z.literal(1)])).min(10).max(1_000),
  config: z.object({
    epochs: z.number().int().min(1).max(500).optional(),
    learningRate: z.number().positive().max(1).optional(),
    l2: z.number().min(0).max(10).optional(),
    threshold: z.number().positive().max(0.999999).optional(),
  }).optional(),
});

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const mlJson = (status: number, body: Record<string, unknown>) =>
    mlJsonBase(status, body, requestId, elapsedMs(started));
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-ml-train",
    limit: 6,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return withContractHeaders(rateLimitResponse, requestId, elapsedMs(started));
  const auth = authorizeMLRequest(request, "ISABELLA_ML_TRAIN_TOKEN");
  if (auth === "not_configured") return mlJson(503, { error: "ML_TRAINING_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });

  const body = await readMLJson(request);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "ML_TRAINING_INPUT_INVALID", issues: parsed.error.issues.map((issue) => ({ path: issue.path, code: issue.code })) });
  if (parsed.data.X.length !== parsed.data.y.length || parsed.data.X.some((row) => row.length !== parsed.data.featureNames.length)) {
    return mlJson(400, { error: "ML_FEATURE_SCHEMA_MISMATCH" });
  }
  if (new Set(parsed.data.featureNames).size !== parsed.data.featureNames.length) return mlJson(400, { error: "ML_FEATURE_NAMES_DUPLICATE" });

  try {
    const datasetHash = hashNativeMLDataset(parsed.data);
    const consent = await pool.query(
      `SELECT consent_ref
       FROM public.isabella_ml_training_consents
       WHERE consent_ref = $1
         AND territory_id = $2
         AND dataset_id = $3
         AND dataset_sha256 = $4
         AND purpose = 'model_training'
         AND status = 'granted'
         AND granted_at <= now()
         AND (expires_at IS NULL OR expires_at > now())
         AND revoked_at IS NULL
       LIMIT 1`,
      [parsed.data.consentRef, parsed.data.territoryId, parsed.data.datasetId, datasetHash],
    );
    if (consent.rowCount !== 1) {
      return mlJson(403, { error: "TRAINING_CONSENT_NOT_VERIFIED" });
    }

    const { config, ...trainingInput } = parsed.data;
    const result = trainBinaryClassifier({
      ...trainingInput,
      trainingAuthorized: true,
    }, config);
    const inserted = await pool.query(
      `INSERT INTO public.isabella_ml_models
        (model_id, territory_id, dataset_id, consent_ref, dataset_hash, model_hash, algorithm, status, model_artifact, metrics, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11)
       ON CONFLICT (model_id) DO NOTHING
       RETURNING model_id`,
      [result.model.modelId, result.model.territoryId, result.model.datasetId, parsed.data.consentRef, result.datasetHash,
        result.model.modelHash, result.model.algorithm, result.model.status, JSON.stringify(result.model),
        JSON.stringify(result.validation), "ml-training-service"],
    );
    if (inserted.rowCount !== 1) return mlJson(409, { error: "MODEL_ID_ALREADY_EXISTS", modelId: result.model.modelId });
    return mlJson(201, {
      modelId: result.model.modelId, modelHash: result.model.modelHash, datasetHash: result.datasetHash,
      status: result.model.status, trainingRows: result.trainingRows, validationRows: result.validationRows,
      metrics: result.validation, deploymentEligible: false, reason: result.reason,
      consentReferenceRecorded: true, consentReferenceVerified: true,
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && typeof error.code === "string" &&
        ["TRAINING_NOT_AUTHORIZED", "PROVENANCE_INVALID", "DATASET_ROWS_INVALID", "FEATURES_INVALID", "FEATURE_SCHEMA_MISMATCH", "LABELS_INVALID", "FEATURE_NAMES_INVALID", "DATASET_TOO_SMALL", "HYPERPARAMETERS_INVALID", "HOLDOUT_CLASS_BALANCE_INVALID"].includes(error.code)) {
      return mlJson(422, { error: error.code });
    }
    return mlJson(503, { error: "ML_TRAINING_UNAVAILABLE" });
  }
}
