import { contractHeaders, elapsedMs, resolveRequestId, withContractHeaders } from "@/lib/api/contract";
import { verifyCeroBearer } from "@/lib/isabella/cero-auth";
import { assessCeroThreat, classifyCeroError } from "@/lib/isabella/cero-guard";
import { IsabellaCeroKernel, isCeroFederation, type CeroFederation, type CeroLane } from "@/lib/isabella/cero-kernel";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const kernel = new IsabellaCeroKernel();
const LANES = new Set<CeroLane>(["turbo", "batch", "guardian"]);

function asLane(value: unknown): CeroLane | null {
  return typeof value === "string" && LANES.has(value as CeroLane) ? (value as CeroLane) : null;
}

function asFederation(value: unknown): CeroFederation | null {
  return isCeroFederation(value) ? value : null;
}

export async function GET(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-cero-status",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));
  const auth = verifyCeroBearer(request);
  if (!auth.ok) {
    return Response.json(
      { success: false, requestId, error: { code: auth.reason, message: "Autenticación requerida o inválida (fail-closed)." } },
      { status: 403, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }

  return Response.json(
    {
      success: true,
      requestId,
      data: {
        scope: "local-isolated",
        evidenceLevel: "observed-local",
        auth: { mode: auth.mode },
        kernel: kernel.status(),
        guard: { name: "cero-guard", operationalVerification: "UNVERIFIED", mode: "heuristic-local" },
      },
    },
    { status: 200, headers: contractHeaders(requestId, elapsedMs(started)) },
  );
}

export async function POST(request: Request) {
  const started = performance.now();
  const requestId = resolveRequestId(request);
  const limited = await enforcePublicRateLimit(request, {
    scope: "isabella-cero-run",
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) return withContractHeaders(limited, requestId, elapsedMs(started));
  const auth = verifyCeroBearer(request);
  if (!auth.ok) {
    return Response.json(
      { success: false, requestId, error: { code: auth.reason, message: "Autenticación requerida o inválida (fail-closed)." } },
      { status: 403, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return Response.json(
        { success: false, requestId, error: { code: "INVALID_JSON", message: "Body JSON requerido." } },
        { status: 400, headers: contractHeaders(requestId, elapsedMs(started)) },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json(
      { success: false, requestId, error: { code: "INVALID_JSON", message: "Body JSON requerido." } },
      { status: 400, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }

  const lane = asLane(body.lane ?? "turbo");
  const federation = asFederation((body.principal as Record<string, unknown> | undefined)?.federation);
  const subject = (body.principal as Record<string, unknown> | undefined)?.subject;
  const scopes = (body.principal as Record<string, unknown> | undefined)?.scopes;
  const action = body.action;
  const payload = body.payload;

  if (!lane || !federation || typeof subject !== "string" || !subject.trim() || !Array.isArray(scopes) || typeof action !== "string" || !action.trim()) {
    return Response.json(
      { success: false, requestId, error: { code: "INVALID_REQUEST", message: "Campos requeridos: principal{subject,federation,scopes[]}, action, payload(object), lane." } },
      { status: 400, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return Response.json(
      { success: false, requestId, error: { code: "INVALID_PAYLOAD", message: "payload debe ser un objeto JSON." } },
      { status: 400, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }

  const textToAssess = JSON.stringify({ action, payload }).slice(0, 20_000);
  const threat = assessCeroThreat(textToAssess);
  if (threat.status === "BLOCK") {
    return Response.json(
      {
        success: false,
        requestId,
        error: { code: "THREAT_BLOCKED", message: "Entrada bloqueada por política local de seguridad (fail-closed)." },
        data: { threat, operationalVerification: "UNVERIFIED" },
      },
      { status: 403, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }

  try {
    const result = await kernel.hyper.submit(lane, { subject, federation, scopes: scopes.filter((s): s is string => typeof s === "string") }, action, payload);
    const status = result.ok ? 200 : result.error === "BACKPRESSURE" ? 429 : result.error === "SCOPE_DENIED" || result.error === "CROSS_FEDERATION_DENIED" ? 403 : 400;
    return Response.json(
      {
        success: result.ok,
        requestId,
        data: { scope: "local-isolated", evidenceLevel: "observed-local", threat, result, kernel: kernel.status() },
        ...(result.ok ? {} : { error: { code: result.error ?? "CERO_KERNEL_ERROR", message: "Ejecución local denegada o inválida (fail-closed)." } }),
      },
      { status, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  } catch (err) {
    const classified = classifyCeroError(err);
    return Response.json(
      { success: false, requestId, error: { code: "CERO_KERNEL_EXCEPTION", message: "Fallo local controlado." }, data: { classified } },
      { status: 500, headers: contractHeaders(requestId, elapsedMs(started)) },
    );
  }
}
