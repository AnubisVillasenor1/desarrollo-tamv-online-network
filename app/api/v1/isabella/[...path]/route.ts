import { handleIsabellaRequest } from "@/lib/isabella/api";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ path: string[] }> };

async function dispatch(request: Request, context: RouteContext): Promise<Response> {
  const rateLimitResponse = await enforcePublicRateLimit(request, {
    scope: "isabella-api",
    limit: 120,
    windowMs: 60_000,
  });
  if (rateLimitResponse) return rateLimitResponse;
  const { path } = await context.params;
  return handleIsabellaRequest(request, path);
}

export function GET(request: Request, context: RouteContext): Promise<Response> {
  return dispatch(request, context);
}

export function POST(request: Request, context: RouteContext): Promise<Response> {
  return dispatch(request, context);
}
