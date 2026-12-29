import { z } from "zod";

import { loadCorpus } from "@/lib/isabella/api";
import { orchestrateIsabella } from "@/lib/isabella/orchestrator";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  message: z.string().trim().min(1).max(4000),
  purpose: z.string().trim().min(1).max(160).optional(),
  recordMission: z.boolean().optional(),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-orchestrate",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) {
    return Response.json({ success: false, error: "ORIGIN_NOT_ALLOWED" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  let body: unknown;
  try {
    body = await readJsonBody(request, 16_384);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return Response.json({ success: false, error: "INVALID_REQUEST_BODY" }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    return Response.json({ success: false, error: "INVALID_REQUEST_BODY" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ success: false, error: "INVALID_ORCHESTRATION_REQUEST" }, { status: 422, headers: { "Cache-Control": "no-store" } });
  }

  const corpus = loadCorpus(process.cwd());
  const result = await orchestrateIsabella(
    { message: parsed.data.message, purpose: parsed.data.purpose },
    { env: process.env, corpus, now: new Date() },
  );

  return Response.json(
    { success: true, data: result },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" } },
  );
}
