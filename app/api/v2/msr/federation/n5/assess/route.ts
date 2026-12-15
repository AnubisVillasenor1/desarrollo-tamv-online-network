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
 * Reads the validator's local HWM and peer attestations from PostgreSQL.
 * A clear HWM result is only one prerequisite; it is not a signing or policy grant.
 */
export async function POST(request: Request): Promise<Response> {
  const input = await readFederationWriteBody(request, "msr-f-n5-assessment");
  if (input instanceof Response) return input;

  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    return federationProblem(422, "MSR_F_N5_ASSESSMENT_SCHEMA_INVALID", "La solicitud requiere federación y validatorId válidos.");
  }

  try {
    const result = await assessFederationWatermark(pool, parsed.data);
    return NextResponse.json({
      success: true,
      data: result,
      note: "watermarkClear sólo confirma que la cabeza local no está por detrás de la evidencia HWM disponible; no concede autoridad ni habilita por sí sola una firma.",
    }, {
      headers: FEDERATION_NO_STORE,
    });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
