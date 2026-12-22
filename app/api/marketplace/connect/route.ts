import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { creatorStripeAccounts } from "@/lib/db/schema"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import {
  connectAccountStatus,
  connectIdempotencyKey,
  marketplaceOrigin,
  stripeConnectRequest,
  type StripeConnectedAccount,
} from "@/lib/marketplace/stripe-connect"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const countrySchema = z.string().regex(/^[A-Z]{2}$/)

type StripeAccountLink = { url: string; expires_at: number }

async function getSession(request: Request) {
  try {
    return await auth.api.getSession({ headers: request.headers })
  } catch {
    return null
  }
}

async function createAccountLink(accountId: string) {
  const origin = marketplaceOrigin()
  const form = new URLSearchParams({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${origin}/marketplace/creator?connect=refresh`,
    return_url: `${origin}/marketplace/creator?connect=complete`,
  })
  return stripeConnectRequest<StripeAccountLink>("/account_links", { method: "POST", form })
}

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "marketplace-connect-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await getSession(request)
  if (!session?.user) return apiError("Inicia sesión para consultar tu cuenta de vendedor.", 401)

  const [saved] = await db.select().from(creatorStripeAccounts)
    .where(eq(creatorStripeAccounts.userId, session.user.id)).limit(1)
  if (!saved) return apiJson({ account: null })

  try {
    const latest = await stripeConnectRequest<StripeConnectedAccount>(`/accounts/${encodeURIComponent(saved.stripeAccountId)}`)
    const status = connectAccountStatus(latest)
    await db.update(creatorStripeAccounts).set({
      onboardingStatus: status,
      chargesEnabled: latest.charges_enabled,
      payoutsEnabled: latest.payouts_enabled,
      detailsSubmitted: latest.details_submitted,
      updatedAt: new Date(),
    }).where(and(
      eq(creatorStripeAccounts.userId, session.user.id),
      eq(creatorStripeAccounts.stripeAccountId, latest.id),
    ))
    return apiJson({
      account: {
        status,
        chargesEnabled: latest.charges_enabled,
        payoutsEnabled: latest.payouts_enabled,
        detailsSubmitted: latest.details_submitted,
        country: saved.country,
      },
    })
  } catch {
    return apiError("No fue posible verificar el estado de Connect.", 502)
  }
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "marketplace-connect-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen de solicitud no válido.", 403)
  const session = await getSession(request)
  if (!session?.user) return apiError("Inicia sesión para iniciar el alta de vendedor.", 401)
  if (!session.user.emailVerified) return apiError("Verifica tu correo antes de crear una cuenta de vendedor.", 403)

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
  const parsed = z.object({ country: countrySchema }).strict().safeParse(body)
  if (!parsed.success) return apiError("Selecciona un código de país ISO 3166-1 de dos letras.", 400)

  try {
    const [existing] = await db.select().from(creatorStripeAccounts)
      .where(eq(creatorStripeAccounts.userId, session.user.id)).limit(1)
    if (existing && existing.country.trim().toUpperCase() !== parsed.data.country) {
      return apiError("La cuenta ya está asociada a otro país. Contacta a soporte antes de cambiarlo.", 409)
    }

    let accountId = existing?.stripeAccountId
    if (!accountId) {
      const idempotencyKey = connectIdempotencyKey(session.user.id)
      const form = new URLSearchParams({
        type: "express",
        country: parsed.data.country,
        email: session.user.email,
        "capabilities[card_payments][requested]": "true",
        "capabilities[transfers][requested]": "true",
        "metadata[tamv_user_id]": session.user.id,
      })
      const created = await stripeConnectRequest<StripeConnectedAccount & { id: string }>("/accounts", {
        method: "POST",
        form,
        idempotencyKey,
      })
      accountId = created.id
      await db.insert(creatorStripeAccounts).values({
        userId: session.user.id,
        stripeAccountId: accountId,
        country: parsed.data.country,
        stripeIdempotencyKey: idempotencyKey,
        onboardingStatus: connectAccountStatus(created),
        chargesEnabled: created.charges_enabled,
        payoutsEnabled: created.payouts_enabled,
        detailsSubmitted: created.details_submitted,
        updatedAt: new Date(),
      }).onConflictDoNothing()

      const [saved] = await db.select({ stripeAccountId: creatorStripeAccounts.stripeAccountId })
        .from(creatorStripeAccounts).where(eq(creatorStripeAccounts.userId, session.user.id)).limit(1)
      if (!saved || saved.stripeAccountId !== accountId) {
        return apiError("No fue posible asegurar el registro único de la cuenta de vendedor.", 409)
      }
    }

    const link = await createAccountLink(accountId)
    return apiJson({ url: link.url, expiresAt: link.expires_at }, 200)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    if (message === "stripe_not_configured" || message === "connect_idempotency_not_configured" || message === "marketplace_origin_not_configured") {
      return apiError("El onboarding de Stripe Connect no está configurado en este entorno.", 503)
    }
    return apiError("No fue posible iniciar el onboarding de Stripe Connect.", 502)
  }
}
