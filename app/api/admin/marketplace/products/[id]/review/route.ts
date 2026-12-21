import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { getAppRole } from "@/lib/auth-helpers"
import { db } from "@/lib/db"
import { creatorMarketplaceProducts } from "@/lib/db/schema"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const reviewSchema = z.object({ status: z.enum(["approved", "rejected"]) }).strict()

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "admin-marketplace-products-id-review-patch", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen de solicitud no válido.", 403)
  try {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return apiError("Inicia sesión para revisar publicaciones.", 401)
    if (await getAppRole(session.user.id) !== "admin") return apiError("Se requiere autorización administrativa.", 403)

    let body: unknown
    try {
      body = await readJsonBody(request, 1_024)
    } catch (error) {
      if (error instanceof RequestBodyError) {
        const status = error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400
        return apiError(error.message, status)
      }
      return apiError("Solicitud JSON no válida.", 400)
    }
    const parsed = reviewSchema.safeParse(body)
    if (!parsed.success) return apiError("La decisión editorial no es válida.", 400)
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) return apiError("Publicación no encontrada.", 404)

    const [updated] = await db.update(creatorMarketplaceProducts).set({
      status: parsed.data.status,
      reviewedBy: session.user.id,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    }).where(and(
      eq(creatorMarketplaceProducts.id, id),
      eq(creatorMarketplaceProducts.status, "pending_review"),
    )).returning({ id: creatorMarketplaceProducts.id, status: creatorMarketplaceProducts.status })

    if (!updated) return apiError("La publicación no está pendiente de revisión.", 409)
    return apiJson({ product: updated })
  } catch {
    return apiError("No fue posible guardar la revisión.", 503)
  }
}
