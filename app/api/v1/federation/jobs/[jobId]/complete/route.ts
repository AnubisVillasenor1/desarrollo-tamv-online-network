import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateFederationNode, completeFederationJob } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationProblem, federationRuntimeError } from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

type Context = { params: Promise<{ jobId: string }> };

const schema = z.object({
  leaseToken: z.string().uuid(),
  succeeded: z.boolean(),
  result: z.record(z.string(), z.unknown()).optional(),
  errorCode: z.string().trim().min(1).max(128).regex(/^[A-Z0-9._:-]+$/u).optional(),
}).strict();

export async function POST(request: Request, context: Context): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "federation-node-complete", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const authenticated = await authenticateFederationNode(request);
    const { jobId } = await context.params;
    if (!/^[0-9a-f-]{36}$/iu.test(jobId)) return federationProblem(400, "FEDERATION_JOB_ID_INVALID", "Identificador de tarea inválido.");
    const parsed = schema.safeParse(authenticated.body);
    if (!parsed.success) return federationProblem(422, "FEDERATION_JOB_RESULT_SCHEMA_INVALID", "El resultado no cumple el contrato.");
    const result = await completeFederationJob({
      node: authenticated.node,
      jobId,
      leaseToken: parsed.data.leaseToken,
      succeeded: parsed.data.succeeded,
      result: parsed.data.result,
      errorCode: parsed.data.errorCode,
    });
    return NextResponse.json({ success: true, data: result }, { headers: FEDERATION_NO_STORE });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
