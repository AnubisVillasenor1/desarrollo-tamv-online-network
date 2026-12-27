import { handleIsabellaRequest } from "@/lib/isabella/api";
import { elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type RouteContext = { params: Promise<{ path: string[] }> };

async function dispatch(request: Request, context: RouteContext): Promise<Response> {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  // Fail-closed: sin limitador disponible en producción no se despacha a la
  // capa interna. Límite estricto fase 2 (60/min) sobre el 120/min de main:
  // regla strictly-wins, se conserva el más estricto con cabeceras de contrato.
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-internal",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));
  const { path } = await context.params;
  const response = await handleIsabellaRequest(request, path);
  return withContractHeaders(response, requestId, elapsedMs(started));
}

export function GET(request: Request, context: RouteContext): Promise<Response> {
  return dispatch(request, context);
}

export function POST(request: Request, context: RouteContext): Promise<Response> {
  return dispatch(request, context);
}
