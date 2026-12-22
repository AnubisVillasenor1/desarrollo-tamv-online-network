import { handleMsrProxyRequest } from "@/lib/msr/msr-proxy";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ path: string[] }> };

async function dispatch(request: Request, context: RouteContext): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "msr-proxy", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { path } = await context.params;
  return handleMsrProxyRequest(request, path);
}

export function GET(request: Request, context: RouteContext): Promise<Response> {
  return dispatch(request, context);
}
export function POST(request: Request, context: RouteContext): Promise<Response> {
  return dispatch(request, context);
}
