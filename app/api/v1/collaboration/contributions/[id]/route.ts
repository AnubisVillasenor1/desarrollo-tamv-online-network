import { desc, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationMigrations, collaborationPromotions } from "@/lib/db/schema"
import { requireCollaboratorRequest } from "@/lib/collaboration/access"
import {
  canReadContribution,
  getContributionById,
  getContributionReviews,
  hasVerifiedProductionPromotion,
  serializeContribution,
  serializeMigration,
  serializePromotion,
  serializeReview,
} from "@/lib/collaboration/contributions"
import { apiError, apiJson } from "@/lib/http"

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-contributions-id-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  const { id } = await context.params
  try {
    const contribution = await getContributionById(id)
    if (!contribution) return apiError("No se encontró la contribución.", 404)
    if (!await canReadContribution({ userId: principal.user.id, appRole: principal.appRole, contribution })) {
      return apiError("No tienes acceso a esta contribución.", 403)
    }
    const [reviews, migrations, promotions, productionVerified] = await Promise.all([
      getContributionReviews(id),
      db.select().from(collaborationMigrations)
        .where(eq(collaborationMigrations.contributionId, id))
        .orderBy(desc(collaborationMigrations.createdAt))
        .limit(100),
      db.select().from(collaborationPromotions)
        .where(eq(collaborationPromotions.contributionId, id))
        .orderBy(desc(collaborationPromotions.createdAt))
        .limit(20),
      hasVerifiedProductionPromotion(contribution),
    ])
    return apiJson({
      contribution: serializeContribution(contribution),
      reviews: reviews.map(serializeReview),
      migrations: migrations.map(serializeMigration),
      promotions: promotions.map(serializePromotion),
      productionVerified,
    })
  } catch {
    return apiError("No se pudo consultar la contribución.", 503)
  }
}
