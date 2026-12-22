import { randomUUID } from "node:crypto"
import { desc, eq } from "drizzle-orm"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { creatorMarketplaceProducts, creatorStripeAccounts } from "@/lib/db/schema"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const productSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(20).max(5_000),
  priceMinor: z.number().int().min(100).max(100_000_000),
  currency: z.enum(["usd", "mxn"]),
}).strict()

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "marketplace-products-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  try {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return apiError("Inicia sesión para consultar tus publicaciones.", 401)
    const products = await db.select({
      id: creatorMarketplaceProducts.id,
      title: creatorMarketplaceProducts.title,
      description: creatorMarketplaceProducts.description,
      priceMinor: creatorMarketplaceProducts.priceMinor,
      currency: creatorMarketplaceProducts.currency,
      status: creatorMarketplaceProducts.status,
      platformFeePercent: creatorMarketplaceProducts.platformFeePercent,
      createdAt: creatorMarketplaceProducts.createdAt,
    }).from(creatorMarketplaceProducts)
      .where(eq(creatorMarketplaceProducts.sellerUserId, session.user.id))
      .orderBy(desc(creatorMarketplaceProducts.createdAt))
      .limit(50)
    return apiJson({ products })
  } catch {
    return apiError("No fue posible cargar tus publicaciones.", 500)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "marketplace-products-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen de solicitud no válido.", 403)
  try {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return apiError("Inicia sesión para proponer un producto.", 401)
    if (!session.user.emailVerified) return apiError("Verifica tu correo antes de proponer productos.", 403)

    let body: unknown
    try {
      body = await readJsonBody(request, 12_000)
    } catch (error) {
      if (error instanceof RequestBodyError) {
        const status = error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400
        return apiError(error.message, status)
      }
      return apiError("Solicitud JSON no válida.", 400)
    }
    const parsed = productSchema.safeParse(body)
    if (!parsed.success) return apiError("Revisa el título, descripción, importe y moneda del producto.", 400)

    const [sellerAccount] = await db.select({ userId: creatorStripeAccounts.userId })
      .from(creatorStripeAccounts)
      .where(eq(creatorStripeAccounts.userId, session.user.id)).limit(1)
    if (!sellerAccount) return apiError("Inicia primero el alta de vendedor con Stripe Connect.", 409)

    const id = randomUUID()
    const [product] = await db.insert(creatorMarketplaceProducts).values({
      id,
      sellerUserId: session.user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      priceMinor: parsed.data.priceMinor,
      currency: parsed.data.currency,
      status: "pending_review",
      platformFeePercent: 25,
    }).returning({
      id: creatorMarketplaceProducts.id,
      title: creatorMarketplaceProducts.title,
      description: creatorMarketplaceProducts.description,
      priceMinor: creatorMarketplaceProducts.priceMinor,
      currency: creatorMarketplaceProducts.currency,
      status: creatorMarketplaceProducts.status,
      platformFeePercent: creatorMarketplaceProducts.platformFeePercent,
      createdAt: creatorMarketplaceProducts.createdAt,
    })
    return apiJson({ product }, 201)
  } catch {
    return apiError("No fue posible guardar la propuesta de producto.", 500)
  }
}
