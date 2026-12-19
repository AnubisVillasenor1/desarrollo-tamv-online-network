import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import {
  agentSessionProblem,
  readAgentSessionBody,
  rejectCrossOrigin,
  requireAgentSessionActor,
} from "@/lib/agent-session/server";
import { searchLiterature, type LiteraryProvider } from "@/lib/isabella/literary-engine.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const providerSchema = z.enum(["zenodo", "figshare", "crossref", "arxiv", "github"]);
const searchSchema = z.object({
  query: z.string().trim().min(2).max(1_000),
  providers: z.array(providerSchema).min(1).max(5).optional(),
  limit: z.number().int().min(1).max(10).optional(),
  consent_granted: z.literal(true),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const crossOrigin = rejectCrossOrigin(request);
  if (crossOrigin) return crossOrigin;

  const actor = await requireAgentSessionActor(request);
  if ("response" in actor) return actor.response;

  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-literary-search",
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return limited;

  const parsedBody = await readAgentSessionBody(request);
  if ("response" in parsedBody) return parsedBody.response;

  const parsed = searchSchema.safeParse(parsedBody.body);
  if (!parsed.success) {
    return agentSessionProblem(
      400,
      "LITERARY_SEARCH_INVALID",
      parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
    );
  }

  try {
    const result = await searchLiterature({
      query: parsed.data.query,
      providers: parsed.data.providers as LiteraryProvider[] | undefined,
      limit: parsed.data.limit,
      executionId: `lit-${randomUUID()}`,
    });
    const httpStatus = result.status === "FAILED" ? 502 : 200;
    return NextResponse.json(
      {
        ...result,
        audit: {
          actor: "authenticated-user",
          authorization: "authenticated-session",
          consent: "explicit",
          persistence: "not_persisted",
          scientificVerification: "not_performed",
        },
      },
      {
        status: httpStatus,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Vary": "Cookie, Origin",
        },
      },
    );
  } catch {
    return agentSessionProblem(500, "LITERARY_SEARCH_FAILED", "La búsqueda literaria no pudo completarse.");
  }
}
