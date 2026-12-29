import { z } from "zod";
import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { dataCiteStatus, DoiError, mintDoi } from "@/lib/research/doi-datacite";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const mintSchema = z
  .object({
    title: z.string().trim().min(1).max(500),
    creators: z.array(z.string().trim().min(1).max(200)).min(1).max(50),
    publisher: z.string().trim().min(1).max(200),
    publicationYear: z.number().int().min(1900).max(2100),
    resourceType: z.string().trim().min(1).max(40).optional(),
    resourceTypeGeneral: z.string().trim().min(1).max(40).optional(),
    language: z.string().trim().min(2).max(10).optional(),
    url: z.string().url().max(2000).optional(),
    description: z.string().trim().max(5000).optional(),
    suffix: z.string().trim().max(120).optional(),
  })
  .strict();

function response(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}

const DOI_ERROR_STATUS: Record<DoiError["code"], number> = {
  DOI_CONFIG_INVALID: 503,
  DOI_METADATA_INVALID: 422,
  DOI_AUTH_FAILED: 502,
  DOI_METADATA_REJECTED: 422,
  DOI_RATE_LIMITED: 503,
  DOI_UNREACHABLE: 504,
  DOI_RESPONSE_INVALID: 502,
};

/** Estado del registro DataCite; nunca expone credenciales. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "research-doi-get", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  return response({ ok: true, ...dataCiteStatus() });
}

/** Acuña un DOI real en DataCite. Solo administración. */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return response({ ok: false, error: "ORIGIN_NOT_ALLOWED" }, 403);
  const limited = await enforcePublicRateLimit(request, { scope: "research-doi-post", limit: 5, windowMs: 60_000 });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return response({ ok: false, error: "SESSION_VERIFICATION_UNAVAILABLE" }, 503);
  }
  if (!session?.user) return response({ ok: false, error: "AUTHENTICATION_REQUIRED" }, 401);

  let role: Awaited<ReturnType<typeof getAppRole>>;
  try {
    role = await getAppRole(session.user.id);
  } catch {
    return response({ ok: false, error: "ROLE_VERIFICATION_UNAVAILABLE" }, 503);
  }
  if (role !== "admin") return response({ ok: false, error: "ADMIN_ROLE_REQUIRED" }, 403);

  let body: unknown;
  try {
    body = await readJsonBody(request, 64_000);
  } catch (error) {
    return response(
      { ok: false, error: error instanceof RequestBodyError ? error.message : "REQUEST_BODY_INVALID" },
      400,
    );
  }
  const parsed = mintSchema.safeParse(body);
  if (!parsed.success) return response({ ok: false, error: "DOI_METADATA_INVALID" }, 422);

  try {
    const minted = await mintDoi(parsed.data);
    return response({ ok: true, doi: minted }, 201);
  } catch (error) {
    if (error instanceof DoiError) {
      return response({ ok: false, error: error.code, message: error.message, status: error.status }, DOI_ERROR_STATUS[error.code]);
    }
    return response({ ok: false, error: "DOI_UNAVAILABLE" }, 502);
  }
}
