/**
 * Utilidades HTTP de las rutas TOIP. Sin dependencias de autenticación para que
 * las pruebas de contrato puedan importar este módulo.
 */
import { unb64 } from "./crypto.ts";
import { ToipError } from "./errors.ts";
import { readJsonBody, RequestBodyError } from "../http.ts";

export function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const MAX_TOIP_BODY_BYTES = 5 * 1024 * 1024;
export const MAX_TOIP_CONTENT_BYTES = 5 * 1024 * 1024;

export const TOIP_NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
} as const;

export class ToipHttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ToipHttpError";
    this.status = status;
    this.code = code;
  }
}

export function toipJson(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...TOIP_NO_STORE_HEADERS, "content-type": "application/json; charset=utf-8", ...headers },
  });
}

export function toipProblem(status: number, code: string, detail: string): Response {
  return toipJson({ error: detail, code }, status);
}

export async function readToipBody(request: Request, maxBytes = MAX_TOIP_BODY_BYTES): Promise<unknown> {
  try {
    return await readJsonBody(request, maxBytes);
  } catch (error) {
    if (error instanceof RequestBodyError) {
      if (error.code === "payload_too_large") {
        throw new ToipHttpError(413, "TOIP_BODY_TOO_LARGE", "La solicitud excede el tamaño permitido.");
      }
      if (error.code === "unsupported_media_type") {
        throw new ToipHttpError(415, "TOIP_JSON_REQUIRED", "Se requiere contenido application/json.");
      }
    }
    throw new ToipHttpError(400, "TOIP_BODY_INVALID", "La solicitud debe contener JSON UTF-8 válido.");
  }
}

function decodeBase64Content(value: unknown, field: string): Buffer {
  if (typeof value !== "string" || value.length === 0) {
    throw new ToipHttpError(400, "TOIP_CONTENT_INVALID", `${field} debe ser base64 no vacío.`);
  }
  if (value.length > Math.ceil((MAX_TOIP_CONTENT_BYTES * 4) / 3) + 4) {
    throw new ToipHttpError(413, "TOIP_CONTENT_TOO_LARGE", "El contenido excede 5 MiB.");
  }
  let bytes: Buffer;
  try {
    bytes = unb64(value);
  } catch {
    throw new ToipHttpError(400, "TOIP_CONTENT_INVALID", `${field} no es base64 válido.`);
  }
  if (bytes.length > MAX_TOIP_CONTENT_BYTES) {
    throw new ToipHttpError(413, "TOIP_CONTENT_TOO_LARGE", "El contenido excede 5 MiB.");
  }
  return bytes;
}

export function parseVerifyPayload(raw: unknown): { content: Buffer; claimedClassification: string | null } {
  if (!isRecordObject(raw)) {
    throw new ToipHttpError(400, "TOIP_BODY_INVALID", "El cuerpo debe ser un objeto JSON.");
  }
  let content: Buffer;
  if ("content_b64" in raw) {
    content = decodeBase64Content(raw.content_b64, "content_b64");
  } else if (typeof raw.content === "string") {
    const bytes = Buffer.from(raw.content, "utf8");
    if (bytes.length > MAX_TOIP_CONTENT_BYTES) {
      throw new ToipHttpError(413, "TOIP_CONTENT_TOO_LARGE", "El contenido excede 5 MiB.");
    }
    content = bytes;
  } else {
    throw new ToipHttpError(400, "TOIP_CONTENT_REQUIRED", "Se requiere content o content_b64.");
  }
  let claimed: string | null = null;
  if (raw.claimed_classification !== undefined && raw.claimed_classification !== null) {
    if (raw.claimed_classification !== "PRIMARY" && raw.claimed_classification !== "DERIVED") {
      throw new ToipHttpError(400, "TOIP_CLAIM_INVALID", "claimed_classification debe ser PRIMARY o DERIVED.");
    }
    claimed = raw.claimed_classification;
  }
  return { content, claimedClassification: claimed };
}

export function parseRecordPayload(raw: unknown): { record: unknown; content: Buffer | null } {
  if (!isRecordObject(raw) || !("record" in raw)) {
    throw new ToipHttpError(400, "TOIP_BODY_INVALID", "El cuerpo debe incluir record.");
  }
  const content = raw.content_b64 === undefined || raw.content_b64 === null
    ? null
    : decodeBase64Content(raw.content_b64, "content_b64");
  return { record: raw.record, content };
}

function errorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "";
  const candidate = error as { code?: unknown; cause?: unknown };
  if (typeof candidate.code === "string") return candidate.code;
  if (candidate.cause && typeof candidate.cause === "object") {
    const nested = (candidate.cause as { code?: unknown }).code;
    return typeof nested === "string" ? nested : "";
  }
  return "";
}

const UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "42P01",
  "42501",
  "57P01",
  "08006",
  "53300",
]);

export function handleToipRouteError(error: unknown): Response {
  if (error instanceof ToipHttpError) {
    return toipProblem(error.status, error.code, error.message);
  }
  if (error instanceof ToipError) {
    if (error.name === "ToipConfigurationError") {
      return toipProblem(503, "TOIP_NOT_CONFIGURED", error.message);
    }
    return toipProblem(422, "TOIP_RULE_VIOLATION", error.message);
  }
  if (UNAVAILABLE_CODES.has(errorCode(error))) {
    return toipProblem(503, "TOIP_STORE_UNAVAILABLE", "El almacén TOIP no está disponible.");
  }
  console.error("[toip] error interno:", error instanceof Error ? error.name : "desconocido");
  return toipProblem(500, "TOIP_INTERNAL_ERROR", "Error interno al procesar la solicitud TOIP.");
}
