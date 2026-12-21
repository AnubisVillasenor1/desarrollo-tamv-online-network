import { createHash } from "node:crypto"

import { getLiveAtlasSnapshot } from "@/lib/atlas/atlas-snapshot"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const revalidate = 300

const NO_STORE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }

/**
 * Atlas vivo público de TAMV: clasificación de repositorios, relaciones por
 * etiquetas compartidas y deuda canónica del archivo documental.
 *
 * Fail-closed: si el atlas no pasa su propia validación (o contiene una cadena
 * con forma de credencial) no se publica.
 */
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "public-atlas-live-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const { atlas, errors } = getLiveAtlasSnapshot()
  if (errors.length > 0) {
    return Response.json({ ok: false, error: "LIVE_ATLAS_INVALID" }, { status: 503, headers: NO_STORE })
  }

  const body = JSON.stringify({ ok: true, ...atlas })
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
}
