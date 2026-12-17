import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { FederationRuntimeError } from "@/lib/federation/heptafederation-runtime";

export const FEDERATION_NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

export function federationProblem(status: number, code: string, detail: string): Response {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    { status, headers: { ...FEDERATION_NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

export function federationRuntimeError(error: unknown): Response {
  if (error instanceof FederationRuntimeError) {
    return federationProblem(error.status, error.code, error.message);
  }
  return federationProblem(503, "FEDERATION_RUNTIME_UNAVAILABLE", "El plano federado no pudo completar la operación.");
}

export async function requireFederationAdmin(request: Request): Promise<{ userId: string } | Response> {
  if (!isSameOriginRequest(request)) {
    return federationProblem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  }
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return federationProblem(503, "SESSION_VERIFICATION_UNAVAILABLE", "No se pudo verificar la sesión.");
  }
  if (!session?.user) return federationProblem(401, "AUTH_REQUIRED", "Inicia sesión para administrar el plano federado.");
  let role: string;
  try {
    role = await getAppRole(session.user.id);
  } catch {
    return federationProblem(503, "ROLE_LOOKUP_UNAVAILABLE", "No se pudo comprobar el rol de operador.");
  }
  if (role !== "admin") return federationProblem(403, "FEDERATION_ADMIN_REQUIRED", "Esta operación requiere rol admin.");
  return { userId: session.user.id };
}

export async function readFederationJson(request: Request, maxBytes = 32 * 1024): Promise<unknown | Response> {
  try {
    return await readJsonBody(request, maxBytes);
  } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413
        : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return federationProblem(
      status,
      error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_JSON",
      error instanceof Error ? error.message : "Se requiere JSON válido.",
    );
  }
}

export async function requireFederationSession(request: Request): Promise<{ userId: string; role: string } | Response> {
  if (!isSameOriginRequest(request)) return federationProblem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return federationProblem(503, "SESSION_VERIFICATION_UNAVAILABLE", "No se pudo verificar la sesión.");
  }
  if (!session?.user) return federationProblem(401, "AUTH_REQUIRED", "Inicia sesión para consultar el estado federado.");
  try {
    const role = await getAppRole(session.user.id);
    return { userId: session.user.id, role };
  } catch {
    return federationProblem(503, "ROLE_LOOKUP_UNAVAILABLE", "No se pudo comprobar el rol.");
  }
}
