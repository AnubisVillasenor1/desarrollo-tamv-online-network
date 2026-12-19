import { NextResponse } from "next/server";
import { z } from "zod";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import {
  agentSessionProblem,
  readAgentSessionBody,
  rejectCrossOrigin,
  requireAgentSessionActor,
} from "@/lib/agent-session/server";
import { resolveDoi } from "@/lib/isabella/literary-engine.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const resolveSchema = z.object({
  doi: z.string().trim().min(5).max(512),
  consent_granted: z.literal(true),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-literary-identifier",
    limit: 20,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const parsedBody = await readAgentSessionBody(request);
  if ("response" in parsedBody) return parsedBody.response;
  const parsed = resolveSchema.safeParse(parsedBody.body);
  if (!parsed.success) {
    return agentSessionProblem(400, "LITERARY_IDENTIFIER_INVALID", "Se requiere un DOI y consentimiento explícito.");
  }

  try {
    const record = await resolveDoi(parsed.data.doi);
    return NextResponse.json({
      status: "COMPLETED",
      record,
      verification: {
        doiIdentity: "exact_match",
        documentContent: "not_acquired",
        scientificClaim: "not_assessed",
        persistence: "not_persisted",
      },
    }, {
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Vary": "Cookie, Origin",
      },
    });
  } catch (error) {
    const code = error instanceof Error && "code" in error && typeof error.code === "string"
      ? error.code
      : "DOI_RESOLUTION_FAILED";
    const status = code === "DOI_INVALID" ? 400 : code === "PROVIDER_TIMEOUT" ? 504 : 502;
    return agentSessionProblem(status, code, "No fue posible resolver y validar el DOI con Crossref.");
  }
}
