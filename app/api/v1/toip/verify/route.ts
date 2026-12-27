import { verifyToipRecord, type ToipSignedRecord } from "@/lib/toip/v0_3";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
import { handleToipRouteError } from "@/lib/toip/http";
import { readLimitedText } from "@/lib/http/read-limited-text";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
const MAX_BYTES = 256 * 1024;
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

/** Stateless cryptographic verification; it does not persist records or certify identity/truth. */
export async function POST(request: Request): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "v1-toip-verify-post",
    limit: 60,
    windowMs: 60_000,
  });
  if (limited) return limited;
  try {
    if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
      return Response.json({ valid: false, error: "unsupported_media_type" }, { status: 415, headers });
    }

    const limitedBody = await readLimitedText(request, MAX_BYTES);
    if (!limitedBody.ok) {
      if (limitedBody.reason === "too_large") {
        return Response.json({ valid: false, error: "payload_too_large", maxBytes: MAX_BYTES }, { status: 413, headers });
      }
      return Response.json({ valid: false, error: limitedBody.reason === "invalid_length" ? "invalid_content_length" : "unreadable_body" }, { status: 400, headers });
    }

    let body: unknown;
    try {
      body = JSON.parse(limitedBody.text);
    } catch {
      return Response.json({ valid: false, error: "invalid_json" }, { status: 400, headers });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ valid: false, error: "invalid_shape" }, { status: 400, headers });
    }

    const input = body as Record<string, unknown>;
    if (typeof input.content !== "string" || !input.record || typeof input.record !== "object" || Array.isArray(input.record)) {
      return Response.json({ valid: false, error: "record_and_content_required" }, { status: 400, headers });
    }

    const result = verifyToipRecord(input.record as ToipSignedRecord, input.content);
    return Response.json({
      ...result,
      semantics: "Cryptographic integrity only; real-world identity, issuer authority, truth, semantic fidelity, trusted time and persistent registration are not established.",
    }, { status: result.valid ? 200 : 422, headers });
  } catch (error) {
    return handleToipRouteError(error);
  }
}
