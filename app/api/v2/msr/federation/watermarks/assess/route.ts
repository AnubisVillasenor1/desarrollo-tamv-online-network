import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { assessFederationWatermark } from "@/lib/msr/v2/federation-runtime";
import {
  FEDERATION_NO_STORE,
  federationProblem,
  federationRuntimeError,
  readFederationWriteBody,
} from "@/lib/msr/v2/federation-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const requestSchema = z.object({
  federation: z.number().int().min(1).max(7),
  validatorId: z.string().trim().min(1).max(128),
}).strict();

/**
 * The server resolves the latest sealed epoch, local HWM and peer statements.
 * Client-provided heights, epochs and attestations are never trusted.
 */
export async function POST(request: Request): Promise<Response> {
  const input = await readFederationWriteBody(request, "msr-f-watermark-assess");
  if (input instanceof Response) return input;

  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return federationProblem(422, "MSR_F_WATERMARK_ASSESSMENT_SCHEMA_INVALID", "La solicitud requiere federación y validatorId válidos.");
  }

  try {
    const result = await assessFederationWatermark(pool, parsed.data);
    return NextResponse.json({
      success: true,
      data: result,
      // Expose the safety decision at the response root for API consumers.
      // This is a status signal only; it does not grant signing authority.
      n5Required: result.n5Required,
      watermarkClear: result.watermarkClear,
      signingMustRemainBlocked: result.n5Required,
      operatorReviewRequired: result.n5Required,
      note: "watermarkClear sólo confirma que la cabeza local no está por detrás de la evidencia HWM disponible; no concede autoridad ni habilita por sí sola una firma.",
    }, {
      headers: FEDERATION_NO_STORE,
    });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
