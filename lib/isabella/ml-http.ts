import { timingSafeEqual } from "node:crypto";
import { readLimitedText } from "@/lib/http/read-limited-text";
import { contractHeaders } from "@/lib/api/contract";

export const ML_NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

export function mlJson(
  status: number,
  body: Record<string, unknown>,
  requestId?: string,
  durationMs?: number,
): Response {
  if (!requestId) return Response.json(body, { status, headers: ML_NO_STORE_HEADERS });
  const code = typeof body.error === "string" ? body.error : undefined;
  const envelope = status >= 400
    ? { success: false, ...body, code, message: code, requestId }
    : { ...body, requestId };
  return Response.json(envelope, { status, headers: contractHeaders(requestId, durationMs) });
}

export function authorizeMLRequest(request: Request, envName: string): "ok" | "not_configured" | "unauthorized" {
  const expected = envName === "ISABELLA_ML_TRAIN_TOKEN"
    ? process.env.ISABELLA_ML_TRAIN_TOKEN
    : envName === "ISABELLA_ML_REVIEW_TOKEN"
      ? process.env.ISABELLA_ML_REVIEW_TOKEN
      : envName === "ISABELLA_ML_WORKER_TOKEN"
        ? process.env.ISABELLA_ML_WORKER_TOKEN
        : envName === "ISABELLA_ML_INFERENCE_TOKEN"
          ? process.env.ISABELLA_ML_INFERENCE_TOKEN
          : undefined;
  if (!expected || expected.length < 32) return "not_configured";
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) return "unauthorized";
  const supplied = Buffer.from(match[1], "utf8");
  const configured = Buffer.from(expected, "utf8");
  if (supplied.length !== configured.length) return "unauthorized";
  return timingSafeEqual(supplied, configured) ? "ok" : "unauthorized";
}

export async function readMLJson(request: Request, maxBytes = 2_000_000): Promise<{ ok: true; value: unknown } | { ok: false; status: number; code: string }> {
  const type = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (type !== "application/json") return { ok: false, status: 415, code: "UNSUPPORTED_MEDIA_TYPE" };
  const body = await readLimitedText(request, maxBytes);
  if (!body.ok) {
    if (body.reason === "too_large") return { ok: false, status: 413, code: "REQUEST_TOO_LARGE" };
    return { ok: false, status: 400, code: body.reason === "invalid_length" ? "INVALID_CONTENT_LENGTH" : "BODY_UNREADABLE" };
  }
  try { return { ok: true, value: JSON.parse(body.text) as unknown }; } catch { return { ok: false, status: 400, code: "INVALID_JSON" }; }
}
