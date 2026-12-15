import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const FEDERATION_NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export function federationProblem(status: number, code: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    { status, headers: { ...FEDERATION_NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

/** Session protects the HTTP surface; validator signatures prove validator authority. */
export async function readFederationWriteBody(request: Request, scope: string): Promise<unknown | Response> {
  if (!isSameOriginRequest(request)) return federationProblem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return federationProblem(401, "AUTH_REQUIRED", "Inicia sesión para registrar evidencia MSR-F.");
  } catch {
    return federationProblem(503, "AUTH_UNAVAILABLE", "No fue posible comprobar la sesión.");
  }
  const limited = await enforcePublicRateLimit(request, { scope, limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  try {
    return await readJsonBody(request, 32 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return federationProblem(status, error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_BODY",
      error instanceof RequestBodyError ? error.message : "Se requiere JSON válido.");
  }
}

export function federationRuntimeError(error: unknown): Response {
  const candidate = error as { code?: unknown; status?: unknown; message?: unknown };
  const status = typeof candidate?.status === "number" ? candidate.status : 503;
  const code = typeof candidate?.code === "string" ? candidate.code : "MSR_F_RUNTIME_ERROR";
  const detail = typeof candidate?.message === "string" ? candidate.message : "No fue posible completar la operación federada.";
  // A conflict or rollback on a strong lane is an operator/security state,
  // not an ordinary validation error. Return machine-readable fail-closed
  // guidance so API consumers cannot mistake a rejected write for safe signing.
  const n5Required = /^MSR_F_N5_/u.test(code) ||
    code === "MSR_F_EQUIVOCATION" ||
    code === "MSR_F_VOTE_CONFLICT" ||
    code === "MSR_F_STRONG_LANE_CONFLICT" ||
    code === "MSR_F_EDGE_CONFLICT";
  return NextResponse.json({
    type: "about:blank",
    title: code,
    status,
    detail,
    code,
    ...(n5Required ? {
      n5Required: true,
      signingMustRemainBlocked: true,
      operatorReviewRequired: true,
    } : {}),
  }, {
    status,
    headers: { ...FEDERATION_NO_STORE, "Content-Type": "application/problem+json" },
  });
}
