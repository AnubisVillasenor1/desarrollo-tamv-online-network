import { randomUUID } from "node:crypto"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationReviews } from "@/lib/db/schema"
import { requireCollaboratorRequest } from "@/lib/collaboration/access"
import { canReviewContribution, serializeReview } from "@/lib/collaboration/contributions"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { contributionReviewSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-contributions-id-reviews-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  const { id } = await context.params
  let body: unknown
  try {
    body = await readJsonBody(request, 12_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = contributionReviewSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa el tipo, resultado y fundamento de la revisión.", 400)
  const input = parsed.data

  try {
    const result = await db.transaction(async (transaction) => {
      const [contribution] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, id))
        .for("update")
        .limit(1)
      if (!contribution) return { error: "not_found" as const }
      if (!await canReviewContribution({ userId: principal.user.id, appRole: principal.appRole, contribution, transaction })) {
        return { error: "forbidden" as const }
      }
      if (contribution.state !== "review") return { error: "invalid_state" as const }
      if (contribution.scanStatus !== "passed") return { error: "scan_required" as const }
      if (!contribution.headSha || !contribution.baseSha || !contribution.scanEvidenceSha256) return { error: "git_evidence_required" as const }
      if (contribution.proposerId === principal.user.id) return { error: "self_review" as const }
      if (input.outcome === "recused" && !input.conflictOfInterest) return { error: "recusal_conflict_required" as const }
      if (input.outcome === "approved" && input.conflictOfInterest) return { error: "conflicted_approval" as const }

      const [review] = await transaction.insert(collaborationReviews).values({
        id: randomUUID(),
        contributionId: contribution.id,
        reviewerId: principal.user.id,
        kind: input.kind,
        outcome: input.outcome,
        feedback: input.feedback,
        evidenceUrl: input.evidenceUrl ?? null,
        evidenceSha256: input.evidenceSha256 ?? null,
        conflictOfInterest: input.conflictOfInterest,
        revision: contribution.revision,
      }).onConflictDoNothing().returning()
      if (!review) return { error: "duplicate_review" as const }

      await appendCollaborationEvent(transaction, {
        projectId: contribution.projectId,
        contributionId: contribution.id,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "contribution.reviewed",
        subjectRef: review.id,
        metadata: {
          kind: review.kind,
          outcome: review.outcome,
          revision: review.revision,
          headSha: contribution.headSha,
          baseSha: contribution.baseSha,
          scanEvidenceSha256: contribution.scanEvidenceSha256,
          conflictOfInterest: review.conflictOfInterest,
        },
      })
      if (review.kind === "security") {
        await appendCollaborationEvent(transaction, {
          projectId: contribution.projectId,
          contributionId: contribution.id,
          actorUserId: principal.user.id,
          actorRef: `user:${principal.user.id}`,
          action: "external_contribution.security_reviewed",
          subjectRef: review.id,
          outcome: review.outcome === "approved" ? "success" : review.outcome === "rejected" ? "denied" : "failure",
          metadata: { outcome: review.outcome, revision: review.revision, headSha: contribution.headSha, baseSha: contribution.baseSha, scanEvidenceSha256: contribution.scanEvidenceSha256, evidenceSha256: review.evidenceSha256 },
        })
      }
      return { review }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la contribución.", 404)
      if (result.error === "forbidden") return apiError("No tienes permiso de revisión para esta contribución.", 403)
      if (result.error === "invalid_state") return apiError("La contribución no está en revisión.", 409)
      if (result.error === "scan_required") return apiError("La contribución requiere un escaneo aprobado.", 409)
      if (result.error === "git_evidence_required") return apiError("La revisión requiere evidencia del escaneo vinculada al head SHA.", 409)
      if (result.error === "self_review") return apiError("No puedes revisar tu propia contribución.", 403)
      if (result.error === "recusal_conflict_required") return apiError("La abstención debe declarar un conflicto de interés.", 400)
      if (result.error === "conflicted_approval") return apiError("Una revisión con conflicto no puede aprobar.", 400)
      return apiError("Ya registraste una revisión de este tipo para la revisión actual.", 409)
    }
    return apiJson({ review: serializeReview(result.review) }, 201)
  } catch {
    return apiError("No se pudo registrar la revisión.", 503)
  }
}
