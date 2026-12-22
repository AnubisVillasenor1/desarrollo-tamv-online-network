import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationProjects, collaborators } from "@/lib/db/schema"
import { requireCollaboratorRequest } from "@/lib/collaboration/access"
import { isCurrentCla } from "@/lib/collaboration/cla"
import { canWriteContribution, canWriteContributionPath, serializeContribution } from "@/lib/collaboration/contributions"
import {
  classifyDatabaseMigration,
  fetchGithubPullRequestSnapshot,
  type GithubPullRequestSnapshot,
} from "@/lib/collaboration/github-evidence"
import { evaluateGithubEvidenceUpdate, matchesGithubRepository, parseGithubPullRequestUrl } from "@/lib/collaboration/github-webhook"
import { matchesAllowedPath } from "@/lib/collaboration/policy"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { githubPullRequestSyncSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-contributions-id-github-sync-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  const { id } = await context.params
  let pullRequestUrl: string | null = null
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase()
  if (contentType === "application/json") {
    let body: unknown
    try {
      body = await readJsonBody(request, 4_000)
    } catch (error) {
      return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
    }
    const parsed = githubPullRequestSyncSchema.safeParse(body)
    if (!parsed.success) return apiError("La URL del pull request no es válida.", 400)
    pullRequestUrl = parsed.data.pullRequestUrl
  }

  try {
    const [contribution] = await db.select().from(collaborationContributions)
      .where(eq(collaborationContributions.id, id))
      .limit(1)
    if (!contribution) return apiError("No se encontró la contribución.", 404)
    if (!await canWriteContribution({ userId: principal.user.id, appRole: principal.appRole, contribution })) {
      return apiError("No puedes sincronizar esta contribución.", 403)
    }
    const reference = parseGithubPullRequestUrl(pullRequestUrl ?? contribution.stagingPrUrl ?? contribution.sourceUrl)
    if (!reference) return apiError("La contribución no tiene una URL canónica de pull request de GitHub.", 400)
    const [project] = await db.select().from(collaborationProjects)
      .where(eq(collaborationProjects.id, contribution.projectId))
      .limit(1)
    if (!project || project.status === "paused") return apiError("El proyecto está en pausa.", 409)
    if (!matchesGithubRepository(project.stagingRepo, reference.repository, process.env.GITHUB_REPOSITORY_OWNER)) {
      return apiError("El pull request no pertenece al repositorio de staging del proyecto.", 403)
    }

    let snapshot: GithubPullRequestSnapshot
    try {
      snapshot = await fetchGithubPullRequestSnapshot({
        repository: reference.repository,
        number: reference.number,
      })
    } catch {
      return apiError("No se pudo obtener un snapshot válido del pull request.", 503)
    }
    if (snapshot.state !== "open" || snapshot.merged) return apiError("El pull request debe estar abierto para sincronizarse.", 409)

    const result = await db.transaction(async (transaction) => {
      const [current] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, id))
        .for("update")
        .limit(1)
      if (!current) return { error: "not_found" as const }
      if (!["submitted", "analysis", "development", "review", "authorization"].includes(current.state)) {
        return { error: "invalid_state" as const }
      }
      if (!await canWriteContribution({ userId: principal.user.id, appRole: principal.appRole, contribution: current, transaction })) {
        return { error: "forbidden" as const }
      }
      const [currentProject] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, current.projectId))
        .for("update")
        .limit(1)
      if (!currentProject || currentProject.status === "paused") return { error: "project_paused" as const }
      if (!matchesGithubRepository(currentProject.stagingRepo, reference.repository, process.env.GITHUB_REPOSITORY_OWNER)) {
        return { error: "outside_project_scope" as const }
      }
      if (snapshot.state !== "open" || snapshot.merged) return { error: "pull_request_not_open" as const }
      const [proposer] = await transaction.select().from(collaborators)
        .where(eq(collaborators.id, current.proposerId))
        .for("update")
        .limit(1)
      if (!proposer
        || proposer.status !== "active"
        || !isCurrentCla(proposer.claVersion ?? "", proposer.claSha512 ?? "")
        || proposer.githubVerificationStatus !== "verified"
        || !proposer.githubHandle
        || proposer.githubHandle.toLowerCase() !== snapshot.authorLogin.toLowerCase()) {
        return { error: "author_not_verified" as const }
      }
      for (const file of snapshot.files) {
        const paths = file.previousPath ? [file.path, file.previousPath] : [file.path]
        for (const path of paths) {
          if (path !== current.requestedPath && !path.startsWith(`${current.requestedPath}/`)) {
            return { error: "outside_requested_path" as const }
          }
          if (!currentProject.externalContributionPaths.some((pattern) => matchesAllowedPath(path, pattern))) {
            return { error: "outside_project_scope" as const }
          }
          if (!await canWriteContributionPath({
            userId: principal.user.id,
            appRole: principal.appRole,
            contribution: current,
            requestedPath: path,
            transaction,
          })) {
            return { error: "outside_grant" as const }
          }
        }
      }

      const firstGitLink = !current.headSha || !current.baseSha
      const currentReference = parseGithubPullRequestUrl(current.stagingPrUrl)
      const gitUpdate = evaluateGithubEvidenceUpdate({
        currentHeadSha: current.headSha,
        currentBaseSha: current.baseSha,
        nextHeadSha: snapshot.headSha,
        nextBaseSha: snapshot.baseSha,
        currentRepository: currentReference?.repository ?? null,
        nextRepository: reference.repository,
        currentPullRequestNumber: current.stagingPrNumber ?? currentReference?.number ?? null,
        nextPullRequestNumber: snapshot.number,
        state: current.state as "development" | "review" | "authorization",
      })
      const changed = !firstGitLink && gitUpdate.gitContextChanged
      const migration = classifyDatabaseMigration(snapshot.files)
      const now = new Date()
      const [updated] = await transaction.update(collaborationContributions).set({
        state: changed ? "development" : current.state,
        revision: changed ? current.revision + 1 : current.revision,
        scanStatus: changed ? "pending" : current.scanStatus,
        scanEvidenceSha256: changed ? null : current.scanEvidenceSha256,
        scanResult: changed ? null : current.scanResult,
        requiresDatabaseMigration: migration.required,
        sourceUrl: current.sourceUrl ?? reference.url,
        stagingPrNumber: snapshot.number,
        stagingPrUrl: reference.url,
        baseSha: snapshot.baseSha,
        headSha: snapshot.headSha,
        updatedAt: now,
      }).where(eq(collaborationContributions.id, id)).returning()

      if (firstGitLink) {
        await appendCollaborationEvent(transaction, {
          projectId: current.projectId,
          contributionId: current.id,
          actorUserId: principal.user.id,
          actorRef: `user:${principal.user.id}`,
          action: "external_contribution.pr.opened",
          subjectRef: current.id,
          metadata: {
            pullRequestNumber: snapshot.number,
            pullRequestUrl: reference.url,
            headSha: snapshot.headSha,
            baseSha: snapshot.baseSha,
            diffSha256: snapshot.diffSha256,
            authorLogin: snapshot.authorLogin,
          },
        })
      }
      if (changed) {
        await appendCollaborationEvent(transaction, {
          projectId: current.projectId,
          contributionId: current.id,
          actorUserId: principal.user.id,
          actorRef: `user:${principal.user.id}`,
          action: "contribution.state_changed",
          subjectRef: current.id,
          metadata: {
            fromState: current.state,
            toState: "development",
            previousRevision: current.revision,
            revision: current.revision + 1,
            previousHeadSha: current.headSha,
            headSha: snapshot.headSha,
            previousBaseSha: current.baseSha,
            baseSha: snapshot.baseSha,
            previousStagingPrUrl: current.stagingPrUrl,
            stagingPrUrl: reference.url,
            previousStagingPrNumber: current.stagingPrNumber,
            stagingPrNumber: snapshot.number,
            reason: "sincronizacion_github",
          },
        })
      }
      return { contribution: updated, firstGitLink, changed }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la contribución.", 404)
      if (result.error === "forbidden" || result.error === "outside_grant") return apiError("No tienes una concesión vigente para sincronizar este pull request.", 403)
      if (result.error === "invalid_state") return apiError("El estado actual no admite sincronización.", 409)
      if (result.error === "project_paused") return apiError("El proyecto está en pausa.", 409)
      if (result.error === "pull_request_not_open") return apiError("El pull request debe estar abierto para sincronizarse.", 409)
      if (result.error === "author_not_verified") return apiError("El autor del pull request no coincide con el proponente verificado.", 409)
      if (result.error === "outside_requested_path") return apiError("Un archivo queda fuera de la ruta solicitada.", 403)
      if (result.error === "outside_project_scope") return apiError("El pull request no pertenece al repositorio de staging vigente del proyecto.", 403)
      return apiError("Un archivo queda fuera del alcance externo del proyecto.", 403)
    }
    return apiJson({ contribution: serializeContribution(result.contribution), firstGitLink: result.firstGitLink, changed: result.changed })
  } catch {
    return apiError("No se pudo sincronizar el pull request.", 503)
  }
}
