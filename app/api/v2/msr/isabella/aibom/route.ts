// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { NextRequest, NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { verifyAibom, type SignedAibom } from "@/lib/isabella/aibom-generator";
import { rowsOf } from "@/lib/isabella/db-util";
import { allocateReceipt, decide, loadModel, manifestToSigned, reasonCodes, recordReceipt } from "@/lib/isabella/governance-service";
import { extractSvpDigest, getRuntimeConfig } from "@/lib/isabella/runtime";
import { AibomRegisterSchema } from "@/lib/isabella/schemas";
import { store } from "@/lib/isabella/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const cfg = getRuntimeConfig();
  if (!cfg) return NextResponse.json({ error: "ISABELLA_NOT_CONFIGURED", operational: false }, { status: 503 });
  let body;
  try { body = AibomRegisterSchema.parse(await req.json()); }
  catch { return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 }); }

  try {
    const model = await loadModel(store, body.modelId);
    if (!model) return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 404 });
    const signed = body.signedAibom as unknown as SignedAibom;
    const verification = verifyAibom(signed, cfg.aibomTrusted, model.weights_sha256);
    const alloc = allocateReceipt();
    const now = new Date();
    const { decision } = await decide({
      db: store, cfg, operation: "AIBOM_REGISTER", model, actorId: body.assertion.actorId, assertion: body.assertion, now,
      overrides: { aibom: verification, svpPassed: verification.valid && extractSvpDigest(signed.document) !== null, msrTransactionId: alloc.msrTransactionId },
    });
    if (decision.allow !== 1) {
      await recordReceipt(store, cfg, { id: alloc.id, modelId: model.id, operation: "AIBOM_REGISTER", decision });
      return NextResponse.json({ verdict: "DENY", failedFactors: decision.failedFactors, reasons: reasonCodes(decision), breakers: decision.breakers, receiptId: alloc.id }, { status: 403 });
    }
    await store.transaction(async (tx) => {
      await tx.execute(sql`
        INSERT INTO isabella_aibom_manifests (model_id, spdx_id, manifest_json, ed25519_signature, signed_payload_hash, signer_key_id, verified_at)
        VALUES (${model.id}, ${`urn:tamv:isabella:aibom:${model.model_name}:${model.model_version}`}, ${JSON.stringify(signed.document)}::jsonb,
                ${signed.signature}, ${signed.canonicalSha256}, ${signed.signerKeyId}, now())`);
      await recordReceipt(tx, cfg, { id: alloc.id, modelId: model.id, operation: "AIBOM_REGISTER", decision });
    });
    return NextResponse.json({ verdict: "ALLOW", receiptId: alloc.id, msrTransactionId: alloc.msrTransactionId }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "EXECUTION_FAILED" }, { status: 500 });
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const cfg = getRuntimeConfig();
  if (!cfg) return NextResponse.json({ error: "ISABELLA_NOT_CONFIGURED" }, { status: 503 });
  const modelId = req.nextUrl.searchParams.get("modelId");
  if (!modelId || !/^[0-9a-f-]{36}$/i.test(modelId)) return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  try {
    const model = await loadModel(store, modelId);
    if (!model) return NextResponse.json({ error: "MODEL_NOT_FOUND" }, { status: 404 });
    const rows = rowsOf<{ id: string; manifest_json: Record<string, unknown>; ed25519_signature: string; signed_payload_hash: string; signer_key_id: string; created_at: string }>(
      await store.execute(sql`SELECT id, manifest_json, ed25519_signature, signed_payload_hash, signer_key_id, created_at
                              FROM isabella_aibom_manifests WHERE model_id = ${modelId} ORDER BY created_at DESC LIMIT 50`));
    return NextResponse.json({
      modelId,
      manifests: rows.map((r) => {
        const v = verifyAibom(manifestToSigned(r), cfg.aibomTrusted, model.weights_sha256);
        return { id: r.id, createdAt: r.created_at, signerKeyId: r.signer_key_id, payloadHash: r.signed_payload_hash, valid: v.valid, reasons: v.reasons };
      }),
    });
  } catch {
    return NextResponse.json({ error: "EXECUTION_FAILED" }, { status: 500 });
  }
}
