import { isSameOriginRequest, readJsonBody, RequestBodyError } from "../../../../lib/http.ts";
import { enforcePublicRateLimit } from "../../../../lib/rate-limit/server.ts";
import { loadModelConfig } from "../../../../lib/isabella/model/config.ts";
import { chatWithModel } from "../../../../lib/isabella/model/gateway.ts";
import {
  PUBLIC_ASK_MAX_BODY_BYTES,
  PUBLIC_ASK_PURPOSE,
  PUBLIC_ASK_RATE_LIMIT,
  validatePublicAskPayload,
} from "../../../../lib/isabella/public-ask.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
} as const;

function jsonError(message: string, status: number, extraHeaders?: HeadersInit): Response {
  return Response.json(
    { error: message },
    { status, headers: { ...NO_STORE_HEADERS, ...(extraHeaders ?? {}) } },
  );
}

function bodyErrorResponse(error: RequestBodyError): Response {
  switch (error.code) {
    case "payload_too_large":
      return jsonError("La solicitud supera el tamaño permitido.", 413);
    case "unsupported_media_type":
      return jsonError("Content-Type debe ser application/json.", 415);
    case "invalid_utf8":
      return jsonError("El cuerpo debe ser UTF-8 válido.", 400);
    case "invalid_json":
      return jsonError("El cuerpo JSON no es válido.", 400);
    default:
      return jsonError("No se pudo leer el cuerpo de la solicitud.", 400);
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonError("Origen no autorizado.", 403);
  if (request.signal.aborted) return jsonError("La solicitud fue cancelada.", 400);

  const rateLimited = await enforcePublicRateLimit(request, PUBLIC_ASK_RATE_LIMIT);
  if (rateLimited) return rateLimited;

  let payload: unknown;
  try {
    payload = await readJsonBody(request, PUBLIC_ASK_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyError) return bodyErrorResponse(error);
    return jsonError("No se pudo leer el cuerpo de la solicitud.", 400);
  }

  const validated = validatePublicAskPayload(payload);
  if (!validated.ok) return jsonError(validated.message, validated.status);
  if (request.signal.aborted) return jsonError("La solicitud fue cancelada.", 400);

  const configured = loadModelConfig(process.env);
  if (!configured.ok) {
    return jsonError("El servicio de consulta no está configurado en el servidor.", 503);
  }

  const result = await chatWithModel(
    {
      message: validated.question,
      dataClasses: ["public"],
      consentGranted: false,
      humanApproved: false,
      riskLevel: "medium",
      purpose: PUBLIC_ASK_PURPOSE,
      responseLanguage: validated.language,
      signal: request.signal,
    },
    { config: configured.config },
  );

  if (!result.ok) {
    if (result.status === 499) return jsonError("La solicitud fue cancelada.", 400);
    if (result.code === "MODEL_RATE_LIMITED") {
      return jsonError(
        "El servicio de consulta está temporalmente saturado. Inténtalo más tarde.",
        429,
        { "Retry-After": "30" },
      );
    }
    if (result.code === "MODEL_TIMEOUT") {
      return jsonError("El servicio de consulta tardó demasiado. Inténtalo de nuevo.", 504);
    }
    if (
      result.code === "SECRET_MATERIAL" ||
      result.code === "INVALID_MODEL_REQUEST" ||
      result.code === "GOVERNANCE_BLOCKED" ||
      result.code === "CONSENT_REQUIRED" ||
      result.code === "HUMAN_APPROVAL_REQUIRED"
    ) {
      return jsonError("La consulta no puede procesarse con el contenido enviado.", 422);
    }
    if (result.code.startsWith("AI_")) {
      return jsonError("El servicio de consulta no está disponible en este momento.", 503);
    }
    return jsonError("No fue posible obtener una respuesta en este momento.", 502);
  }

  return new Response(result.content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
