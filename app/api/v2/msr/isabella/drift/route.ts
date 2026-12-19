// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { DriftInputError, evaluateDrift } from "@/lib/isabella/drift-detector";
import { rowsOf } from "@/lib/isabella/db-util";
import { authorize, loadModel, reasonCodes } from "@/lib/isabella/governance-service";
import { getRuntimeConfig } from "@/lib/isabella/runtime";
import { DriftRequestSchema } from "@/lib/isabella/schemas";
import { store } from "@/lib/isabella/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const cfg = getRuntimeConfig();
  if (!cfg) return NextResponse.json({ error: "ISABELLA_NOT_CONFIGURED", operational: false }, { status: 503 });
  let body;
  try { body = DriftRequestSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 }); }

  try {
    const model = await loadModel(store, body.modelId);
    if (!model) return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 404 });
    const now = new Date();
    const { decision, receipt } = await authorize({
      db: store, cfg, operation: "RETRAINING", model, actorId: body.assertion.actorId, assertion: body.assertion, now,
    });
    if (decision.allow !== 1) {
      return NextResponse.json({ verdict: "DENY", failedFactors: decision.failedFactors, reasons: reasonCodes(decision), breakers: decision.breakers, receiptId: receipt.id }, { status: 403 });
    }

    let report;
    try {
      report = evaluateDrift({
        referenceScalars: body.reference.scalars, productionScalars: body.production.scalars,
        ...(body.reference.embeddings ? { referenceEmbeddings: body.reference.embeddings } : {}),
        ...(body.production.embeddings ? { productionEmbeddings: body.production.embeddings } : {}),
      });
    } catch (e) {
      if (e instanceof DriftInputError) return NextResponse.json({ error: "INVALID_TELEMETRY", detail: e.message }, { status: 400 });
      throw e;
    }

    const ev = rowsOf<{ id: string }>(await store.execute(sql`
      INSERT INTO isabella_drift_events (model_id, ks_statistic, ks_p_value, psi_score, mmd_distance, drift_detected, status, sample_size)
      VALUES (${model.id}, ${report.ksStatistic}, ${report.ksPValue}, ${report.psi}, ${report.mmdDistance}, ${report.driftDetected}, ${report.status}, ${report.sampleSize})
      RETURNING id`));

    let retrainQueued = false;
    if (report.status === "CRITICAL") {
      const bucket = now.toISOString().slice(0, 13);
      const payload = { modelId: model.id, newVersion: `${model.model_version}+drift.${bucket.replace(/[-T]/g, "")}`, config: { reason: "DRIFT_CRITICAL", driftEventId: ev[0]?.id ?? null } };
      const q = rowsOf<{ id: string }>(await store.execute(sql`
        INSERT INTO isabella_ml_jobs (job_type, model_id, payload, priority, idempotency_key)
        VALUES ('RETRAIN', ${model.id}, ${JSON.stringify(payload)}::jsonb, 10, ${`drift:${model.id}:${bucket}`})
        ON CONFLICT DO NOTHING RETURNING id`));
      retrainQueued = q.length === 1;
    }
    return NextResponse.json({ verdict: "ALLOW", status: report.status, driftDetected: report.driftDetected, reasons: report.reasons,
      ksStatistic: report.ksStatistic, ksPValue: report.ksPValue, psi: report.psi, mmdDistance: report.mmdDistance, retrainQueued, receiptId: receipt.id });
  } catch {
    return NextResponse.json({ error: "EXECUTION_FAILED" }, { status: 500 });
  }
}
