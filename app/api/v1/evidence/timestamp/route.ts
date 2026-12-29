import { z } from "zod";
import { auth } from "@/lib/auth";
import { requestTimestamp, rfc3161Status, TimestampError } from "@/lib/evidence/rfc3161";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const requestSchema = z.object({ data: z.string().min(1).max(32_768) }).strict();

function response(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}

/** Estado público del anclaje RFC 3161; no expone secretos. */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "evidence-timestamp-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  return response({ ok: true, ...rfc3161Status() });
}

/**
 * Sella con una TSA (RFC 3161) la huella SHA-256 de datos aportados por una
 * persona autenticada. Devuelve el sello verificable; no persiste copias.
 */
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return response({ ok: false, error: "ORIGIN_NOT_ALLOWED" }, 403);
  const limited = await enforcePublicRateLimit(request, { scope: "evidence-timestamp-post", limit: 10, windowMs: 60_000 });
  if (limited) return limited;

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return response({ ok: false, error: "SESSION_VERIFICATION_UNAVAILABLE" }, 503);
  }
  if (!session?.user) return response({ ok: false, error: "AUTHENTICATION_REQUIRED" }, 401);

  let body: unknown;
  try {
    body = await readJsonBody(request, 40_000);
  } catch (error) {
    return response(
      { ok: false, error: error instanceof RequestBodyError ? error.message : "REQUEST_BODY_INVALID" },
      400,
    );
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return response({ ok: false, error: "TIMESTAMP_REQUEST_INVALID" }, 422);

  try {
    const anchor = await requestTimestamp({ data: parsed.data.data });
    return response({ ok: true, anchor }, 201);
  } catch (error) {
    if (error instanceof TimestampError) {
      const status = error.code === "TSA_UNREACHABLE" ? 504 : error.code === "TSA_CONFIG_INVALID" ? 503 : 502;
      return response({ ok: false, error: error.code, message: error.message }, status);
    }
    return response({ ok: false, error: "TIMESTAMP_UNAVAILABLE" }, 502);
  }
}
