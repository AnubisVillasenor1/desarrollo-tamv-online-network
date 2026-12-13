import "server-only"

import { and, eq, or } from "drizzle-orm"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { encyclopediaPrivateContent, membershipSubscriptions } from "@/lib/db/schema"
import { membershipEntitlementCondition } from "@/lib/billing/entitlement-query"

export async function getIndividualEncyclopediaEntitlement(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return { session: null, entitled: false as const }

  const [subscription] = await db
    .select({ id: membershipSubscriptions.id })
    .from(membershipSubscriptions)
    .where(and(
      membershipEntitlementCondition(session.user.id),
      // Plus incluye los capítulos privados (capacidad "encyclopedia_private" del catálogo).
      or(eq(membershipSubscriptions.planId, "individual"), eq(membershipSubscriptions.planId, "plus")),
    ))
    .limit(1)

  return { session, entitled: Boolean(subscription) }
}

export async function listPublishedPrivateChapters() {
  return db
    .select({
      slug: encyclopediaPrivateContent.slug,
      title: encyclopediaPrivateContent.title,
      summary: encyclopediaPrivateContent.summary,
      accessTier: encyclopediaPrivateContent.accessTier,
      version: encyclopediaPrivateContent.version,
      license: encyclopediaPrivateContent.license,
      publishedAt: encyclopediaPrivateContent.publishedAt,
      updatedAt: encyclopediaPrivateContent.updatedAt,
    })
    .from(encyclopediaPrivateContent)
    .where(and(
      eq(encyclopediaPrivateContent.status, "published"),
      eq(encyclopediaPrivateContent.accessTier, "individual"),
      eq(encyclopediaPrivateContent.rightsConfirmed, true),
    ))
    .orderBy(encyclopediaPrivateContent.updatedAt)
}
