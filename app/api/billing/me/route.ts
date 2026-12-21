import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { membershipSubscriptions } from "@/lib/db/schema"
import { isMembershipEntitled } from "@/lib/billing/entitlement"
import { deliveredCapabilities } from "@/lib/billing/catalog"
import { apiError, apiJson } from "@/lib/http"
import { desc, eq } from "drizzle-orm"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "billing-me-get", limit: 60, windowMs: 60_000 });
  if (limited) return limited;
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para consultar tus membresías.", 401)

  try {
    const records = await db
      .select({
        id: membershipSubscriptions.id,
        planId: membershipSubscriptions.planId,
        status: membershipSubscriptions.status,
        amountMxn: membershipSubscriptions.amountMxn,
        amountMinor: membershipSubscriptions.amountMinor,
        billingInterval: membershipSubscriptions.billingInterval,
        currency: membershipSubscriptions.currency,
        businessName: membershipSubscriptions.businessName,
        stripeCheckoutUrl: membershipSubscriptions.stripeCheckoutUrl,
        currentPeriodStart: membershipSubscriptions.currentPeriodStart,
        currentPeriodEnd: membershipSubscriptions.currentPeriodEnd,
        cancelAtPeriodEnd: membershipSubscriptions.cancelAtPeriodEnd,
        createdAt: membershipSubscriptions.createdAt,
      })
      .from(membershipSubscriptions)
      .where(eq(membershipSubscriptions.userId, session.user.id))
      .orderBy(desc(membershipSubscriptions.createdAt))
    const now = Date.now()
    const memberships = records.map((record) => {
      const { stripeCheckoutUrl, ...safeRecord } = record
      let checkoutUrl: string | null = null
      const ageMs = now - record.createdAt.getTime()
      if (record.status === "pending" && stripeCheckoutUrl && ageMs >= 0 && ageMs < 32 * 60 * 1000) {
        try {
          const candidate = new URL(stripeCheckoutUrl)
          if (candidate.protocol === "https:" && candidate.hostname === "checkout.stripe.com") checkoutUrl = candidate.toString()
        } catch {
          checkoutUrl = null
        }
      }
      const entitled = isMembershipEntitled(record.status, record.currentPeriodEnd, now)
      // Solo se listan capacidades que existen hoy; nunca las planeadas.
      const capabilities = entitled ? deliveredCapabilities(record.planId).map((c) => c.key) : []
      return { ...safeRecord, checkoutUrl, entitled, capabilities }
    })
    return apiJson({ memberships })
  } catch {
    return apiError("El estado de facturación no está disponible. Comprueba que las migraciones estén aplicadas.", 503)
  }
}
