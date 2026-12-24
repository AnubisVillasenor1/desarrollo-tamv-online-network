import { pool } from "@/lib/db";
import { approveNativeMLModel, type NativeMLModel } from "@/lib/isabella/native-ml";
import { authorizeMLRequest, mlJson as mlJsonBase, readMLJson } from "@/lib/isabella/ml-http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { z } from "zod";
import type { PoolClient } from "pg";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const schema = z.object({
  rationale: z.string().min(12).max(2_000),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const mlJson = (status: number, body: Record<string, unknown>) =>
    mlJsonBase(status, body, requestId, elapsedMs(started));
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-ml-review",
    limit: 12,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return withContractHeaders(rateLimitResponse, requestId, elapsedMs(started));
  const auth = authorizeMLRequest(request, "ISABELLA_ML_REVIEW_TOKEN");
  if (auth === "not_configured") return mlJson(503, { error: "ML_REVIEW_NOT_CONFIGURED" });
  if (auth !== "ok") return mlJson(401, { error: "UNAUTHORIZED" });
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,179}$/.test(id)) return mlJson(400, { error: "MODEL_ID_INVALID" });
  const body = await readMLJson(request, 16_000);
  if (!body.ok) return mlJson(body.status, { error: body.code });
  const parsed = schema.safeParse(body.value);
  if (!parsed.success) return mlJson(400, { error: "ML_REVIEW_INPUT_INVALID" });
  const reviewerId = process.env.ISABELLA_ML_REVIEWER_ID?.trim();
  if (!reviewerId || reviewerId.length < 3) return mlJson(503, { error: "ML_REVIEWER_ID_NOT_CONFIGURED" });

  let client: PoolClient | undefined;
  try {
    client = await pool.connect();
    await client.query("BEGIN");
    const current = await client.query(
      "SELECT model_artifact FROM public.isabella_ml_models WHERE model_id = $1 AND status = 'PENDING_REVIEW' FOR UPDATE",
      [id],
    );
    if (current.rowCount !== 1) {
      await client.query("ROLLBACK");
      return mlJson(404, { error: "PENDING_MODEL_NOT_FOUND" });
    }
    const candidate = current.rows[0].model_artifact as NativeMLModel;
    const approved = approveNativeMLModel(candidate, { reviewerId, rationale: parsed.data.rationale });
    const updated = await client.query(
      `UPDATE public.isabella_ml_models
       SET model_artifact = $2::jsonb, model_hash = $3, status = 'APPROVED',
           reviewed_by = $4, review_rationale = $5, reviewed_at = now()
       WHERE model_id = $1 AND status = 'PENDING_REVIEW'
       RETURNING model_id`,
      [id, JSON.stringify(approved), approved.modelHash, reviewerId, parsed.data.rationale],
    );
    if (updated.rowCount !== 1) {
      await client.query("ROLLBACK");
      return mlJson(409, { error: "MODEL_REVIEW_CONFLICT" });
    }
    await client.query("COMMIT");
    return mlJson(200, { modelId: id, modelHash: approved.modelHash, status: "APPROVED", reviewerId, reviewedAt: approved.approval?.approvedAt });
  } catch {
    try { if (client) await client.query("ROLLBACK"); } catch { /* rollback best effort */ }
    return mlJson(503, { error: "ML_REVIEW_UNAVAILABLE" });
  } finally {
    client?.release();
  }
}
