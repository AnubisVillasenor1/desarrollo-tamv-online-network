import { createHash } from "node:crypto"

import archiveJson from "@/data/archive/documentacion-total-tamv-online.v1.json"
import {
  archiveDocumentUrl,
  searchDocuments,
  validateDocumentArchive,
  type DocumentArchive,
} from "@/lib/archive/document-archive"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const revalidate = 300

const archive = archiveJson as unknown as DocumentArchive
const archiveErrors = validateDocumentArchive(archive)

/**
 * Índice público de solo lectura del archivo documental TAMV derivado de
 * `OsoPanda1/documentacion-total-tamv-online`. Devuelve metadatos y enlaces al
 * repositorio de origen; no copia documentos ni certifica su contenido.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "public-document-archive-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  // Fail closed: un índice que se contradice no se publica.
  if (archiveErrors.length > 0) {
    return Response.json(
      { ok: false, error: "DOCUMENT_ARCHIVE_INVALID" },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
    )
  }

  try {
    const url = new URL(request.url)
    const limitParam = url.searchParams.get("limit")
    const result = searchDocuments(archive, {
      q: url.searchParams.get("q"),
      category: url.searchParams.get("categoria"),
      onlyCanonical: url.searchParams.get("canonicos") === "1",
      limit: limitParam === null ? null : Number(limitParam),
    })

    const body = JSON.stringify({
      schema: archive.schema,
      snapshotDate: archive.snapshotDate,
      source: archive.source,
      statement: archive.statement,
      summary: archive.summary,
      categories: archive.categories,
      duplicates: archive.duplicates,
      query: result.query,
      total: result.total,
      matched: result.matched,
      returned: result.returned,
      documents: result.documents.map((document) => ({
        ...document,
        sourceUrl: archiveDocumentUrl(archive.source, document.file),
      })),
    })
    const etag = `"${createHash("sha256").update(body).digest("hex")}"`
    const headers = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
    })
    const conditionalTags = request.headers.get("if-none-match")?.split(",").map((tag) => tag.trim()) ?? []
    if (conditionalTags.some((tag) => tag === "*" || tag.replace(/^W\//u, "") === etag)) {
      return new Response(null, { status: 304, headers })
    }
    return new Response(body, { status: 200, headers })
  } catch {
    return Response.json(
      { ok: false, error: "DOCUMENT_ARCHIVE_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
    )
  }
}
