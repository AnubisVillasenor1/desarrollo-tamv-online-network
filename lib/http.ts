import { NextResponse } from "next/server.js"

import { apiErrorEnvelope, contractHeaders } from "./api/contract.ts"

export type RequestBodyErrorCode =
  | "payload_too_large"
  | "unsupported_media_type"
  | "invalid_utf8"
  | "invalid_json"
  | "request_body_unreadable"

export class RequestBodyError extends Error {
  readonly code: RequestBodyErrorCode;

  constructor(message: string, code: RequestBodyErrorCode) {
    super(message)
    this.name = "RequestBodyError"
    this.code = code
  }
}

export function isSameOriginRequest(request: Request) {
  const originHeader = request.headers.get("origin")
  if (!originHeader || request.headers.get("sec-fetch-site") === "cross-site") return false
  try {
    const origin = new URL(originHeader)
    if ((origin.protocol !== "http:" && origin.protocol !== "https:") || origin.username || origin.password) return false

    // Next may normalize request.url to an internal host while Host preserves the public origin.
    const target = new URL(request.url)
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",", 1)[0]?.trim()
    const host = forwardedHost || request.headers.get("host")?.trim()
    if (host) {
      target.port = ""
      target.host = host
    }
    const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim()
    if (forwardedProtocol) {
      if (forwardedProtocol !== "http" && forwardedProtocol !== "https") return false
      target.protocol = `${forwardedProtocol}:`
    }
    return origin.origin === target.origin
  } catch {
    return false
  }
}

export async function readJsonBody(request: Request, maxBytes = 32_768): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase()
  if (contentType !== "application/json") {
    throw new RequestBodyError("Se requiere contenido JSON.", "unsupported_media_type")
  }

  const bytes = await readRawBody(request, maxBytes)
  let raw: string
  try {
    raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    throw new RequestBodyError("El cuerpo debe ser UTF-8 válido.", "invalid_utf8")
  }

  try {
    return JSON.parse(raw) as unknown
  } catch {
    throw new RequestBodyError("El JSON no tiene un formato válido.", "invalid_json")
  }
}

export async function readRawBody(request: Request, maxBytes = 32_768): Promise<Uint8Array> {
  const length = request.headers.get("content-length")
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 0 || (length !== null && !/^\d+$/.test(length))) {
    throw new RequestBodyError("Longitud de solicitud inválida.", "request_body_unreadable")
  }
  if (Number(length) > maxBytes) {
    try {
      void request.body?.cancel().catch(() => undefined)
    } catch {
      // A cancellation failure must not change the size classification.
    }
    throw new RequestBodyError("La solicitud excede el tamaño permitido.", "payload_too_large")
  }

  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined
  try {
    reader = request.body?.getReader()
  } catch {
    throw new RequestBodyError("No se pudo leer el cuerpo de la solicitud.", "request_body_unreadable")
  }

  const chunks: Uint8Array[] = []
  let totalBytes = 0
  if (reader) {
    // One deadline for the entire body. Cancellation resolves pending reads as
    // done, so reject before passing even a syntactically valid prefix on.
    const stream = reader
    let expired = false
    const deadline = setTimeout(() => {
      expired = true
      void stream.cancel().catch(() => undefined)
    }, 15_000)
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (expired) throw new RequestBodyError("Tiempo de lectura agotado.", "request_body_unreadable")
        if (done) break
        if (!value.byteLength) continue
        totalBytes += value.byteLength
        if (totalBytes > maxBytes) {
          try {
            void reader.cancel().catch(() => undefined)
          } catch {
            // Preserve payload_too_large even when the stream cannot be cancelled.
          }
          throw new RequestBodyError("La solicitud excede el tamaño permitido.", "payload_too_large")
        }
        chunks.push(value)
      }
    } catch (error) {
      if (error instanceof RequestBodyError) throw error
      throw new RequestBodyError("No se pudo leer el cuerpo de la solicitud.", "request_body_unreadable")
    } finally {
      clearTimeout(deadline)
      try {
        reader.releaseLock()
      } catch {
        // Releasing a broken stream must not mask its established error classification.
      }
    }
  }

  const bytes = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

export interface ApiResponseOptions {
  requestId?: string
  code?: string
  durationMs?: number
}

/**
 * Error histórico `{ error: message }`; con `requestId` emite el envelope
 * común de Fase 2 (`success/code/message/requestId`) conservando `error`
 * como string para no romper clientes existentes.
 */
export function apiError(message: string, status: number, options: ApiResponseOptions = {}) {
  if (!options.requestId) {
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } })
  }
  return NextResponse.json(
    apiErrorEnvelope({ status, message, code: options.code, requestId: options.requestId }),
    { status, headers: contractHeaders(options.requestId, options.durationMs) },
  )
}

export function apiJson<T>(data: T, status = 200, options: ApiResponseOptions = {}) {
  const headers = options.requestId
    ? contractHeaders(options.requestId, options.durationMs)
    : { "Cache-Control": "no-store" }
  return NextResponse.json(data, { status, headers })
}

/** A request may carry no body; when a Content-Type is sent, the body must be JSON. */
export async function readOptionalJsonBody(request: Request, maxBytes = 2_048): Promise<unknown> {
  if (!request.headers.get("content-type")) return {}
  return readJsonBody(request, maxBytes)
}
