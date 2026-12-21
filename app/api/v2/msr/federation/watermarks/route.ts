import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { recordWatermarkHead } from "@/lib/msr/v2/federation-runtime";
import { FEDERATION_NO_STORE, federationRuntimeError, federationProblem, readFederationWriteBody } from "@/lib/msr/v2/federation-http";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const requestSchema = z.object({
  v: z.literal(2),
  federation: z.number().int().min(1).max(7),
  attester: z.string().min(1).max(128),
  epoch: z.number().int().nonnegative().safe(),
  height: z.number().int().nonnegative().safe(),
  headCertSha256: z.string().regex(/^[a-f0-9]{64}$/u),
  signature: z.string().regex(/^[a-f0-9]{128}$/u),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "v2-msr-federation-watermarks-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const input = await readFederationWriteBody(request, "msr-f-watermark-write");
  if (input instanceof Response) return input;
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return federationProblem(422, "MSR_F_WATERMARK_SCHEMA_INVALID", "La marca de agua no cumple el esquema HWM v2.");
  try {
    const result = await recordWatermarkHead(pool, parsed.data);
    return NextResponse.json({
      success: true,
      data: result,
      note: "La aceptación de una atestación no equivale a una evaluación HWM. Consulta POST /api/v2/msr/federation/watermarks/assess para conocer n5Required.",
    }, {
      status: result.status === "inserted" ? 201 : 200,
      headers: { ...FEDERATION_NO_STORE, "Idempotent-Replay": String(result.status === "duplicate") },
    });
  } catch (error) {
    const response = federationRuntimeError(error);
    return response;
  }
}
