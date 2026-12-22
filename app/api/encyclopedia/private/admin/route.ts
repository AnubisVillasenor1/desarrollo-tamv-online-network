import { desc, eq, sql } from "drizzle-orm"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { encyclopediaPrivateContent } from "@/lib/db/schema"
import { getAppRole } from "@/lib/auth-helpers"
import { apiError, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Cookie, Authorization",
  "X-Content-Type-Options": "nosniff",
}

const inputSchema = z.object({
  slug: z.string().trim().min(3).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(5).max(240),
  summary: z.string().trim().min(12).max(1200),
  contentMarkdown: z.string().trim().min(50).max(180_000),
  status: z.enum(["draft", "published", "withdrawn"]),
  accessTier: z.literal("individual"),
  sourceUrl: z.string().trim().max(2000).optional().or(z.literal("")),
  license: z.string().trim().min(3).max(160),
  rightsConfirmed: z.boolean().default(false),
}).strict()

async function authorizeEditor(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  const user = session?.user
  if (!user || typeof user.id !== "string" || user.id.length === 0) {
    return { error: "authentication_required" as const }
  }
  const role = await getAppRole(user.id)
  if (role !== "admin" && role !== "editor") return { error: "editor_role_required" as const }
  return { user }
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "encyclopedia-private-admin-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const access = await authorizeEditor(request)
    if ("error" in access) return Response.json({ error: access.error }, { status: access.error === "authentication_required" ? 401 : 403, headers: privateHeaders })
    const slug = new URL(request.url).searchParams.get("slug")
    if (slug) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) {
        return Response.json({ error: "not_found" }, { status: 404, headers: privateHeaders })
      }
      const [chapter] = await db.select({
        slug: encyclopediaPrivateContent.slug,
        title: encyclopediaPrivateContent.title,
        summary: encyclopediaPrivateContent.summary,
        contentMarkdown: encyclopediaPrivateContent.contentMarkdown,
        status: encyclopediaPrivateContent.status,
        accessTier: encyclopediaPrivateContent.accessTier,
        version: encyclopediaPrivateContent.version,
        sourceUrl: encyclopediaPrivateContent.sourceUrl,
        license: encyclopediaPrivateContent.license,
        rightsConfirmed: encyclopediaPrivateContent.rightsConfirmed,
        rightsConfirmedBy: encyclopediaPrivateContent.rightsConfirmedBy,
        rightsConfirmedAt: encyclopediaPrivateContent.rightsConfirmedAt,
        publishedAt: encyclopediaPrivateContent.publishedAt,
        updatedAt: encyclopediaPrivateContent.updatedAt,
      }).from(encyclopediaPrivateContent).where(eq(encyclopediaPrivateContent.slug, slug)).limit(1)
      if (!chapter) return Response.json({ error: "not_found" }, { status: 404, headers: privateHeaders })
      return Response.json({ chapter }, { headers: privateHeaders })
    }
    const chapters = await db.select({
      slug: encyclopediaPrivateContent.slug,
      title: encyclopediaPrivateContent.title,
      summary: encyclopediaPrivateContent.summary,
      status: encyclopediaPrivateContent.status,
      accessTier: encyclopediaPrivateContent.accessTier,
      version: encyclopediaPrivateContent.version,
      license: encyclopediaPrivateContent.license,
      rightsConfirmed: encyclopediaPrivateContent.rightsConfirmed,
      publishedAt: encyclopediaPrivateContent.publishedAt,
      updatedAt: encyclopediaPrivateContent.updatedAt,
    }).from(encyclopediaPrivateContent).orderBy(desc(encyclopediaPrivateContent.updatedAt)).limit(200)
    return Response.json({ chapters }, { headers: privateHeaders })
  } catch {
    return Response.json({ error: "private_encyclopedia_unavailable" }, { status: 503, headers: privateHeaders })
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "encyclopedia-private-admin-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen de solicitud no válido.", 403)
  try {
    const access = await authorizeEditor(request)
    const accessError = "error" in access ? access.error : undefined
    if (accessError) return apiError(accessError, accessError === "authentication_required" ? 401 : 403)
    const editor = access.user
    if (!editor) return apiError("authentication_required", 401)
    let body: unknown
    try {
      body = await readJsonBody(request, 200_000)
    } catch (error) {
      if (error instanceof RequestBodyError) {
        const status = error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400
        return apiError(error.message, status)
      }
      return apiError("No se pudo leer la solicitud.", 400)
    }
    const parsed = inputSchema.safeParse(body)
    if (!parsed.success) return apiError("El contenido no cumple el esquema editorial requerido.", 400)
    const input = parsed.data
    let sourceUrl: string | null = null
    if (input.sourceUrl) {
      try {
        const candidate = new URL(input.sourceUrl)
        if (candidate.protocol !== "https:" || candidate.username || candidate.password) {
          return apiError("La fuente debe usar HTTPS y no incluir credenciales.", 400)
        }
        sourceUrl = candidate.toString()
      } catch {
        return apiError("La URL de fuente no es válida.", 400)
      }
    }
    if (input.status === "published" && !input.rightsConfirmed) {
      return apiError("La publicación requiere confirmar los derechos de uso y la autorización del contenido.", 400)
    }
    if (input.status === "published" && input.license === "TAMV-PRIVATE-CONTENT-DRAFT") {
      return apiError("No se puede publicar contenido con licencia provisional. Registra la licencia o autorización de uso.", 400)
    }

    const now = new Date()
    await db.insert(encyclopediaPrivateContent).values({
      slug: input.slug,
      title: input.title,
      summary: input.summary,
      contentMarkdown: input.contentMarkdown,
      status: input.status,
      accessTier: "individual",
      version: 1,
      sourceUrl,
      license: input.license,
      rightsConfirmed: input.rightsConfirmed,
      rightsConfirmedBy: input.rightsConfirmed ? editor.id : null,
      rightsConfirmedAt: input.rightsConfirmed ? now : null,
      publishedAt: input.status === "published" ? now : null,
      createdBy: editor.id,
      createdAt: now,
      updatedAt: now,
    }).onConflictDoUpdate({
      target: encyclopediaPrivateContent.slug,
      set: {
        title: input.title,
        summary: input.summary,
        contentMarkdown: input.contentMarkdown,
        status: input.status,
        accessTier: "individual",
        version: sql`${encyclopediaPrivateContent.version} + 1`,
        sourceUrl,
        license: input.license,
        rightsConfirmed: input.rightsConfirmed,
        rightsConfirmedBy: input.rightsConfirmed ? editor.id : null,
        rightsConfirmedAt: input.rightsConfirmed ? now : null,
        publishedAt: input.status === "published" ? now : null,
        updatedAt: now,
      },
    })
    return Response.json({ ok: true, slug: input.slug, status: input.status }, { status: 201, headers: privateHeaders })
  } catch {
    return Response.json({ error: "private_encyclopedia_unavailable" }, { status: 503, headers: privateHeaders })
  }
}
