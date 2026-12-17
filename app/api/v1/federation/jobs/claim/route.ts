import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateFederationNode, claimFederationJob, FEDERATION_TASKS } from "@/lib/federation/heptafederation-runtime";
import { FEDERATION_NO_STORE, federationProblem, federationRuntimeError } from "@/lib/federation/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const schema = z.object({
  limit: z.number().int().min(1).max(3).default(1),
  supportedTasks: z.array(z.enum(FEDERATION_TASKS)).min(1).max(FEDERATION_TASKS.length),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "federation-node-claim", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const authenticated = await authenticateFederationNode(request);
    const parsed = schema.safeParse(authenticated.body);
    if (!parsed.success) return federationProblem(422, "NODE_CLAIM_SCHEMA_INVALID", "El nodo debe declarar las tareas que puede ejecutar.");
    const job = await claimFederationJob(
      authenticated.node,
      parsed.data.supportedTasks,
      parsed.data.limit,
    );
    return NextResponse.json({ success: true, data: job }, {
      headers: { ...FEDERATION_NO_STORE, "Retry-After": job ? "0" : "4" },
    });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
