import { NextResponse } from "next/server";
import { z } from "zod";
import { enqueueFederationJob, FEDERATION_CODES } from "@/lib/federation/heptafederation-runtime";
import {
  FEDERATION_NO_STORE,
  federationProblem,
  federationRuntimeError,
  readFederationJson,
  requireFederationAdmin,
} from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  federationCode: z.enum(FEDERATION_CODES),
  // Isabella inference is enqueued only through its consent- and M.U.O.-gated F5 route.
  taskType: z.enum(["runtime.health", "federation.echo", "knowledge.lookup"]),
  payload: z.record(z.string(), z.unknown()).default({}),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const operator = await requireFederationAdmin(request);
  if (operator instanceof Response) return operator;
  const limited = await enforcePublicRateLimit(request, { scope: "federation-job-enqueue", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const body = await readFederationJson(request, 32 * 1024);
  if (body instanceof Response) return body;
  const parsed = schema.safeParse(body);
  if (!parsed.success) return federationProblem(422, "FEDERATION_JOB_SCHEMA_INVALID", "La tarea no cumple el contrato de encolado.");
  try {
    const result = await enqueueFederationJob({
      federationCode: parsed.data.federationCode,
      taskType: parsed.data.taskType,
      payload: parsed.data.payload,
      requestedBy: operator.userId,
    });
    return NextResponse.json({ success: true, data: result }, { status: 202, headers: FEDERATION_NO_STORE });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
