import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { assessFederationWatermark, FederationRuntimeError } from "@/lib/msr/v2/federation-runtime";
import { FEDERATION_NO_STORE, federationProblem, federationRuntimeError, readFederationWriteBody } from "@/lib/msr/v2/federation-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const attestationSchema = z.object({
  v: z.literal(2),
  federation: z.number().int().min(1).max(32767),
  attester: z.string().min(1).max(128),
  epoch: z.number().int().nonnegative().safe(),
  height: z.number().int().nonnegative().safe(),
  headCertSha256: hash,
  signature: z.string().regex(/^[a-f0-9]{128}$/u),
}).strict();

const requestSchema = z.object({
  federation: z.number().int().min(1).max(7),
  membershipEpoch: z.number().int().nonnegative().safe(),
  local: z.object({
    epoch: z.number().int().nonnegative().safe(),
    height: z.number().int().nonnegative().safe(),
  }).strict(),
  attestations: z.array(attestationSchema).min(1).max(256),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const input = await readFederationWriteBody(request, "msr-f-watermark-assess");
  if (input instanceof Response) return input;
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return federationProblem(422, "MSR_F_WATERMARK_ASSESSMENT_SCHEMA_INVALID", "La evaluación de HWM no cumple el esquema esperado.");
  try {
    const result = await assessFederationWatermark(pool, parsed.data);
    return NextResponse.json({
      success: true,
      data: result,
      note: "La evaluación verifica firmas de pares contra una época sellada. N5 evita firmar mientras no exista consenso verificable; no sustituye un anclaje monotónico externo al almacén restaurable.",
    }, { headers: FEDERATION_NO_STORE });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
