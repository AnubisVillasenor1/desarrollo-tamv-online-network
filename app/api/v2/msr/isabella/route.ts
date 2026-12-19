// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { NextRequest, NextResponse } from "next/server";
import { verifyAibom } from "@/lib/isabella/aibom-generator";
import { authorize, latestDriftStatus, loadLatestManifest, loadModel, manifestToSigned, reasonCodes } from "@/lib/isabella/governance-service";
import { getMeshStatus } from "@/lib/isabella/heartbeat";
import { getPorts } from "@/lib/isabella/ports";
import { getRuntimeConfig } from "@/lib/isabella/runtime";
import { InferenceRequestSchema } from "@/lib/isabella/schemas";
import { store } from "@/lib/isabella/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOT_CONFIGURED = { error: "ISABELLA_NOT_CONFIGURED", operational: false, fallback: "LOCAL_EXTRACTIVE" } as const;

async function localFallback(prompt: string) {
  const fb = getPorts().fallback;
  if (!fb) return null;
  try { return await fb.answer(prompt); } catch { return null; }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const cfg = getRuntimeConfig();
  if (!cfg) return NextResponse.json(NOT_CONFIGURED, { status: 503 });
  let body;
  try { body = InferenceRequestSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 }); }

  try {
    const model = await loadModel(store, body.modelId);
    if (!model) return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 404 });
    const now = new Date();
    const { decision, receipt } = await authorize({
      db: store, cfg, operation: "INFERENCE", model, actorId: body.assertion.actorId, assertion: body.assertion, now, prompt: body.prompt,
    });

    if (decision.allow !== 1) {
      return NextResponse.json({
        verdict: "DENY", failedFactors: decision.failedFactors, reasons: reasonCodes(decision), breakers: decision.breakers,
        operational: !decision.setOperationalFalse, fallback: decision.fallback,
        fallbackAnswer: decision.fallback ? await localFallback(body.prompt) : null,
        receiptId: receipt.id, msrTransactionId: receipt.msrTransactionId,
      }, { status: 403 });
    }

    const port = getPorts().inference;
    if (!port) {
      return NextResponse.json({ error: "INFERENCE_PORT_NOT_CONFIGURED", fallback: "LOCAL_EXTRACTIVE", fallbackAnswer: await localFallback(body.prompt), receiptId: receipt.id }, { status: 503 });
    }
    const out = await port.infer({ model, prompt: body.prompt });
    return NextResponse.json({ verdict: "ALLOW", output: out.output, sources: out.sources, receiptId: receipt.id, msrTransactionId: receipt.msrTransactionId });
  } catch {
    return NextResponse.json({ error: "EXECUTION_FAILED", operational: false, fallback: "LOCAL_EXTRACTIVE", fallbackAnswer: await localFallback(body.prompt) }, { status: 500 });
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const cfg = getRuntimeConfig();
  if (!cfg) return NextResponse.json(NOT_CONFIGURED, { status: 503 });
  const modelId = req.nextUrl.searchParams.get("modelId");
  if (!modelId || !/^[0-9a-f-]{36}$/i.test(modelId)) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  try {
    const model = await loadModel(store, modelId);
    if (!model) return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 404 });
    const m = await loadLatestManifest(store, modelId);
    const aibom = m ? verifyAibom(manifestToSigned(m), cfg.aibomTrusted, model.weights_sha256) : null;
    const mesh = await getMeshStatus(store, new Date());
    return NextResponse.json({
      model: { id: model.id, name: model.model_name, version: model.model_version, status: model.status, active: model.is_active },
      aibom: aibom ? { valid: aibom.valid, reasons: aibom.reasons } : null,
      drift: await latestDriftStatus(store, modelId),
      mesh: { operational: mesh.operational, stale: mesh.stale },
    });
  } catch {
    return NextResponse.json({ error: "EXECUTION_FAILED" }, { status: 500 });
  }
}
