import { createHash } from "node:crypto"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaborationContributions, collaborationProjects, collaborators } from "@/lib/db/schema"
import { requireCollaboratorRequest } from "@/lib/collaboration/access"
import { isCurrentCla } from "@/lib/collaboration/cla"
import { canWriteContribution, canWriteContributionPath, serializeContribution } from "@/lib/collaboration/contributions"
import {
  classifyDatabaseMigration,
  fetchGithubPullRequestSnapshot,
  GithubEvidenceError,
  type GithubPullRequestSnapshot,
} from "@/lib/collaboration/github-evidence"
import { matchesAllowedPath } from "@/lib/collaboration/policy"
import { scanContribution } from "@/lib/collaboration/scanner"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { contributionScanSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-contributions-id-scan-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  const { id } = await context.params
  let body: unknown
  try {
    body = await readJsonBody(request, 16_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = contributionScanSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa el identificador y el manifiesto de conectores.", 400)
  const input = parsed.data
  if (input.contributionId !== id) return apiError("El identificador no coincide con la ruta.", 400)

  try {
    const [contribution] = await db.select().from(collaborationContributions)
      .where(eq(collaborationContributions.id, id))
      .limit(1)
    if (!contribution) return apiError("No se encontró la contribución.", 404)
    if (!await canWriteContribution({ userId: principal.user.id, appRole: principal.appRole, contribution })) {
      return apiError("No puedes escanear esta contribución.", 403)
    }
    if (contribution.state !== "development") {
      return apiError("La contribución debe estar en desarrollo para un nuevo escaneo.", 409)
    }
    if (!contribution.headSha || !contribution.baseSha || !contribution.stagingPrNumber) {
      return apiError("El pull request debe tener head y base SHA verificados antes del escaneo.", 409)
    }
    const [project] = await db.select().from(collaborationProjects)
      .where(eq(collaborationProjects.id, contribution.projectId))
      .limit(1)
    if (!project || project.status === "paused") return apiError("El proyecto está en pausa.", 409)
    const repository = resolveRepository(project.stagingRepo)
    if (!repository) return apiError("El repositorio de staging no está configurado.", 503)

    let snapshot: GithubPullRequestSnapshot
    try {
      snapshot = await fetchGithubPullRequestSnapshot({
        repository,
        number: contribution.stagingPrNumber,
        headSha: contribution.headSha,
        baseSha: contribution.baseSha,
      })
    } catch (error) {
      if (error instanceof GithubEvidenceError) {
        const conflict = ["head_sha_mismatch", "base_sha_mismatch", "file_limit_exceeded", "invalid_file", "blob_too_large", "blob_sha_mismatch", "invalid_base64", "unsupported_binary"].includes(error.code)
        return apiError("No se pudo obtener un snapshot válido del pull request.", conflict ? 409 : 503)
      }
      return apiError("No se pudo obtener el pull request desde GitHub.", 503)
    }

    const result = await db.transaction(async (transaction) => {
      const [current] = await transaction.select().from(collaborationContributions)
        .where(eq(collaborationContributions.id, id))
        .for("update")
        .limit(1)
      if (!current) return { error: "not_found" as const }
      if (current.state !== "development") return { error: "invalid_state" as const }
      if (!current.headSha || !current.baseSha || !current.stagingPrNumber
        || current.headSha.toLowerCase() !== snapshot.headSha
        || current.baseSha.toLowerCase() !== snapshot.baseSha
        || current.stagingPrNumber !== snapshot.number) {
        return { error: "stale_git_evidence" as const }
      }
      const [currentProject] = await transaction.select().from(collaborationProjects)
        .where(eq(collaborationProjects.id, current.projectId))
        .for("update")
        .limit(1)
      if (!currentProject || currentProject.status === "paused") return { error: "project_paused" as const }
      const currentRepository = resolveRepository(currentProject.stagingRepo)
      if (!currentRepository || currentRepository.toLowerCase() !== snapshot.repository.toLowerCase()) {
        return { error: "stale_project_repository" as const }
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

      const connectorManifest = input.connectorManifest ?? current.connectorManifest ?? { allowedDomains: [] }
      const scan = scanContribution(
        snapshot.files.map((file) => ({ path: file.path, content: file.content })),
        connectorManifest,
      )
      const migration = classifyDatabaseMigration(snapshot.files)
      const fileEvidence = snapshot.files.map((file) => ({
        path: file.path,
        previousPath: file.previousPath,
        status: file.status,
        blobSha: file.blobSha,
        contentSha256: file.contentSha256,
      }))
      const evidence = {
        contributionId: current.id,
        revision: current.revision,
        baseSha: current.baseSha,
        headSha: current.headSha,
        repository: snapshot.repository,
        pullRequestNumber: snapshot.number,
        diffSha256: snapshot.diffSha256,
        evidenceVersion: snapshot.evidenceVersion,
        files: snapshot.files.map((file) => ({ path: file.path, content: file.content })),
        connectorManifest,
        databaseMigration: migration,
        result: scan,
      }
      const scanEvidenceSha256 = createHash("sha256").update(JSON.stringify(evidence), "utf8").digest("hex")
      const [updated] = await transaction.update(collaborationContributions).set({
        connectorManifest,
        requiresDatabaseMigration: migration.required,
        scanStatus: scan.passed ? "passed" : "failed",
        scanEvidenceSha256,
        scanResult: {
          ...scan,
          source: "github",
          evidenceVersion: snapshot.evidenceVersion,
          repository: snapshot.repository,
          pullRequestNumber: snapshot.number,
          diffSha256: snapshot.diffSha256,
          fileEvidence,
          databaseMigration: migration,
        },
        updatedAt: new Date(),
      }).where(eq(collaborationContributions.id, id)).returning()
      await appendCollaborationEvent(transaction, {
        projectId: current.projectId,
        contributionId: current.id,
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "contribution.scanned",
        subjectRef: current.id,
        outcome: scan.passed ? "success" : "failure",
        metadata: {
          revision: current.revision,
          baseSha: current.baseSha,
          headSha: current.headSha,
          scanStatus: updated.scanStatus,
          scannerVersion: scan.scannerVersion,
          scannedFiles: scan.scannedFiles,
          findings: scan.findings.length,
          scanEvidenceSha256,
          diffSha256: snapshot.diffSha256,
          databaseMigrationRequired: migration.required,
        },
      })
      return { contribution: updated, scan, scanEvidenceSha256 }
    })

    if ("error" in result) {
      if (result.error === "not_found") return apiError("No se encontró la contribución.", 404)
      if (result.error === "outside_grant") return apiError("No puedes escanear esta contribución.", 403)
      if (result.error === "invalid_state") return apiError("La contribución debe estar en desarrollo para un nuevo escaneo.", 409)
      if (result.error === "stale_git_evidence") return apiError("El pull request cambió durante el escaneo.", 409)
      if (result.error === "stale_project_repository") return apiError("El repositorio de staging del proyecto cambió durante el escaneo.", 409)
      if (result.error === "project_paused") return apiError("El proyecto está en pausa.", 409)
      if (result.error === "pull_request_not_open") return apiError("El pull request debe estar abierto para escanearse.", 409)
      if (result.error === "author_not_verified") return apiError("El autor del pull request no coincide con el proponente verificado.", 409)
      if (result.error === "outside_requested_path") return apiError("Un archivo queda fuera de la ruta solicitada.", 403)
      return apiError("Un archivo queda fuera del alcance externo del proyecto.", 403)
    }
    return apiJson({
      contribution: serializeContribution(result.contribution),
      scan: result.scan,
      scanEvidenceSha256: result.scanEvidenceSha256,
      note: "El escaneo estático es heurístico y no constituye una certificación de seguridad.",
    })
  } catch {
    return apiError("No se pudo completar el escaneo.", 503)
  }
}

function resolveRepository(configured: string): string | null {
  if (configured.includes("/")) return configured
  const owner = process.env.GITHUB_REPOSITORY_OWNER?.trim()
  return owner ? `${owner}/${configured}` : null
}
