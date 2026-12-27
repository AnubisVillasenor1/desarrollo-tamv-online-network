import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { getBookpiEvidenceRegistry } from "@/lib/isabella/cognitive/bookpi-runtime";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { requestBodyErrorStatus } from "@/lib/api/contract";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

function fail(status: number, code: string, detail: string) {
  return NextResponse.json({ success: false, code, detail }, { status, headers: NO_STORE });
}

const ERROR_STATUS: Record<string, number> = {
  EVIDENCE_INVALID: 422,
  EVIDENCE_ID_CONFLICT: 409,
  EVIDENCE_DIGEST_MISMATCH: 409,
  EVIDENCE_NOT_FOUND: 404,
  EVIDENCE_STORE_UNAVAILABLE: 503,
};

/**
 * Registro y consulta de evidencias BookPI (append-only, digest SHA-256).
 * Requiere sesión y PostgreSQL con la migración 0065; sin base falla cerrado.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return fail(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  const limited = await enforcePublicRateLimit(request, { scope: "v2-bookpi-evidence-post", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session?.user) return fail(401, "AUTH_REQUIRED", "Se requiere sesión.");
  let body: unknown;
  try {
    body = await readJsonBody(request, 16_384);
  } catch (error) {
    return fail(error instanceof RequestBodyError ? requestBodyErrorStatus(error.code) : 400, "INVALID_REQUEST", "Cuerpo JSON no válido.");
  }
  const registry = await getBookpiEvidenceRegistry().catch(() => null);
  if (!registry) return fail(503, "BOOKPI_STORE_NOT_CONFIGURED", "BookPI requiere DATABASE_URL y la migración 0065.");
  const result = await registry.register(body);
  if (!result.ok) return fail(ERROR_STATUS[result.code] ?? 422, result.code, "No se pudo registrar la evidencia.");
  return NextResponse.json({ success: true, data: result.value }, { status: 201, headers: NO_STORE });
}

export async function GET(request: Request) {
  if (!isSameOriginRequest(request)) return fail(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");
  const limited = await enforcePublicRateLimit(request, { scope: "v2-bookpi-evidence-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
  if (!session?.user) return fail(401, "AUTH_REQUIRED", "Se requiere sesión.");
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return fail(422, "EVIDENCE_INVALID", "Falta el parámetro id.");
  const registry = await getBookpiEvidenceRegistry().catch(() => null);
  if (!registry) return fail(503, "BOOKPI_STORE_NOT_CONFIGURED", "BookPI requiere DATABASE_URL y la migración 0065.");
  const result = await registry.resolve(id);
  if (!result.ok) return fail(ERROR_STATUS[result.code] ?? 422, result.code, "Evidencia no disponible.");
  return NextResponse.json({ success: true, data: result.value }, { headers: NO_STORE });
}
