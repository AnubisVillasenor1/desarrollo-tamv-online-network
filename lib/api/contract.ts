/**
 * Contrato HTTP común de la API de METAVERSO TAMV (Fase 2).
 *
 * Capa aditiva y retrocompatible: el campo histórico `error` sigue siendo
 * string (mensaje o código, según la ruta) y se añaden `code`, `message`,
 * `requestId` y `success: false`. Las respuestas de éxito conservan su forma
 * y sólo ganan cabeceras (`X-Request-Id`, `Server-Timing` cuando se mide).
 * Ninguna función de este módulo inventa estado: un request-id entrante sólo
 * se refleja si cumple el formato acotado; en caso contrario se genera uno.
 */
import { randomUUID } from "node:crypto";

export const API_CONTRACT_VERSION = "1.0.0" as const;
export const REQUEST_ID_HEADER = "x-request-id" as const;

/** Formato aceptado para reflejar un X-Request-Id entrante (sin CRLF ni ruido). */
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/u;

export function resolveRequestId(request?: Request | null, generate: () => string = randomUUID): string {
  const incoming = request?.headers.get(REQUEST_ID_HEADER)?.trim();
  if (incoming && REQUEST_ID_PATTERN.test(incoming)) return incoming;
  return generate();
}

export interface ApiErrorEnvelope {
  success: false;
  /** Campo histórico: código estable si se declara, mensaje en caso contrario. */
  error: string;
  code: string;
  message: string;
  requestId: string;
  retryAfterSeconds?: number;
}

const CODE_PATTERN = /^[A-Z][A-Z0-9_]{2,80}$/u;

export function apiErrorEnvelope(input: {
  status: number;
  message: string;
  code?: string;
  requestId: string;
  retryAfterSeconds?: number;
}): ApiErrorEnvelope {
  const code = input.code && CODE_PATTERN.test(input.code)
    ? input.code
    : defaultErrorCode(input.status);
  return {
    success: false,
    // `error` conserva el mensaje histórico (la UI lo muestra); el código
    // estable viaja en `code`. En rutas ML mensaje y código coinciden.
    error: input.message,
    code,
    message: input.message,
    requestId: input.requestId,
    ...(input.retryAfterSeconds !== undefined ? { retryAfterSeconds: input.retryAfterSeconds } : {}),
  };
}

export function defaultErrorCode(status: number): string {
  switch (status) {
    case 400: return "BAD_REQUEST";
    case 401: return "UNAUTHORIZED";
    case 403: return "FORBIDDEN";
    case 404: return "NOT_FOUND";
    case 409: return "CONFLICT";
    case 413: return "PAYLOAD_TOO_LARGE";
    case 415: return "UNSUPPORTED_MEDIA_TYPE";
    case 422: return "VALIDATION_FAILED";
    case 429: return "RATE_LIMIT_EXCEEDED";
    case 502: return "UPSTREAM_ERROR";
    case 503: return "SERVICE_UNAVAILABLE";
    case 504: return "UPSTREAM_TIMEOUT";
    default: return status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED";
  }
}

export function contractHeaders(requestId: string, durationMs?: number): Record<string, string> {
  const headers: Record<string, string> = {
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "X-Request-Id": requestId,
  };
  if (durationMs !== undefined && Number.isFinite(durationMs) && durationMs >= 0) {
    headers["Server-Timing"] = `app;dur=${durationMs.toFixed(1)}`;
  }
  return headers;
}

export function apiContractError(input: {
  status: number;
  message: string;
  code?: string;
  requestId: string;
  retryAfterSeconds?: number;
  durationMs?: number;
}): Response {
  const headers = contractHeaders(input.requestId, input.durationMs);
  if (input.retryAfterSeconds !== undefined) headers["Retry-After"] = String(input.retryAfterSeconds);
  return Response.json(apiErrorEnvelope(input), { status: input.status, headers });
}

/** Añade X-Request-Id (y Server-Timing si se midió) sin tocar cuerpo ni estado. */
export function withContractHeaders(response: Response, requestId: string, durationMs?: number): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Request-Id", requestId);
  if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
  if (durationMs !== undefined && Number.isFinite(durationMs) && durationMs >= 0) {
    headers.set("Server-Timing", `app;dur=${durationMs.toFixed(1)}`);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** Estado HTTP veraz para errores de cuerpo JSON (antes todo era 400). */
export function requestBodyErrorStatus(code: string): number {
  if (code === "payload_too_large") return 413;
  if (code === "unsupported_media_type") return 415;
  return 400;
}

export function elapsedMs(startedAt: number, now: () => number = () => performance.now()): number {
  return Math.max(0, now() - startedAt);
}
