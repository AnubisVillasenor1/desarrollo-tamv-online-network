import { randomUUID } from "node:crypto"
import { eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { collaboratorClaAcceptances, collaborators } from "@/lib/db/schema"
import { requireCollaboratorRequest } from "@/lib/collaboration/access"
import { TAMV_CLA_SHA512, TAMV_CLA_TEXT, TAMV_CLA_VERSION, isCurrentCla } from "@/lib/collaboration/cla"
import { appendCollaborationEvent } from "@/lib/collaboration/store"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { claAcceptanceSchema, collaboratorRegistrationSchema } from "@/lib/validation"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-collaboration-identity-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  return apiJson({
    collaborator: {
      did: principal.collaborator.did,
      status: principal.collaborator.status,
      githubHandle: principal.collaborator.githubHandle,
      githubVerificationStatus: principal.collaborator.githubVerificationStatus,
      claVersion: principal.collaborator.claVersion,
      claSha512: principal.collaborator.claSha512,
      claSignedAtUtc: principal.collaborator.claSignedAt?.toISOString() ?? null,
    },
    cla: { version: TAMV_CLA_VERSION, sha512: TAMV_CLA_SHA512, text: TAMV_CLA_TEXT },
    didMethodNote: "did:tamv:collab es un identificador interno de TAMV; no es un método DID registrado ante el W3C.",
  })
}

export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-collaboration-identity-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  if (principal.collaborator.status !== "active") return apiError("La identidad no está activa.", 403)
  let body: unknown
  try {
    body = await readJsonBody(request, 8_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = collaboratorRegistrationSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa el handle de GitHub.", 400)
  const githubHandle = parsed.data.githubHandle ?? null
  if (principal.collaborator.githubVerificationStatus === "verified") {
    return apiError("La identidad de GitHub ya está verificada. Debes revocar el vínculo mediante el procedimiento de seguridad antes de cambiarlo.", 409)
  }
  if (githubHandle && principal.collaborator.githubHandle && principal.collaborator.githubHandle.toLowerCase() !== githubHandle.toLowerCase()) {
    return apiError("Ya existe un handle declarado. Vincúlalo mediante GitHub OAuth o solicita una revisión administrativa.", 409)
  }
  try {
    const updated = await db.transaction(async (transaction) => {
      const [current] = await transaction.select().from(collaborators).where(eq(collaborators.id, principal.user.id)).for("update").limit(1)
      if (!current) return null
      if (current.githubVerificationStatus === "verified") return null
      const [record] = await transaction.update(collaborators).set({
        githubHandle,
        githubVerificationStatus: githubHandle ? "declared" : "unlinked",
        updatedAt: new Date(),
      }).where(eq(collaborators.id, principal.user.id)).returning()
      return record
    })
    if (!updated) return apiError("No se pudo actualizar la identidad.", 409)
    return apiJson({ githubHandle: updated.githubHandle, githubVerificationStatus: updated.githubVerificationStatus })
  } catch {
    return apiError("No se pudo actualizar la identidad. El handle podría estar vinculado a otra cuenta.", 409)
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const principal = await requireCollaboratorRequest(request.headers)
  if (!principal) return apiError("Se requiere una sesión autenticada.", 401)
  let body: unknown
  try {
    body = await readJsonBody(request, 8_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = claAcceptanceSchema.safeParse(body)
  if (!parsed.success || !isCurrentCla(parsed.data.version, parsed.data.sha512)) {
    return apiError("La aceptación no corresponde a la versión vigente del CLA.", 400)
  }
  if (principal.collaborator.status !== "active") return apiError("La identidad no está activa.", 403)

  try {
    const acceptedAt = new Date()
    const result = await db.transaction(async (transaction) => {
      const [current] = await transaction.select().from(collaborators).where(eq(collaborators.id, principal.user.id)).for("update").limit(1)
      if (!current || current.status !== "active") return null
      await transaction.insert(collaboratorClaAcceptances).values({
        id: randomUUID(),
        collaboratorId: principal.user.id,
        version: parsed.data.version,
        sha512: parsed.data.sha512,
        acceptedAt,
      })
      const [updated] = await transaction.update(collaborators).set({
        claVersion: parsed.data.version,
        claSha512: parsed.data.sha512,
        claSignedAt: acceptedAt,
        updatedAt: acceptedAt,
      }).where(eq(collaborators.id, principal.user.id)).returning()
      await appendCollaborationEvent(transaction, {
        streamKey: "global:collaborators",
        actorUserId: principal.user.id,
        actorRef: `user:${principal.user.id}`,
        action: "collaborator.cla.signed",
        subjectRef: updated.did,
        metadata: { version: parsed.data.version, sha512: parsed.data.sha512 },
      })
      return updated
    })
    if (!result) return apiError("No se pudo registrar la aceptación.", 409)
    return apiJson({ accepted: true, version: result.claVersion, sha512: result.claSha512, acceptedAtUtc: result.claSignedAt?.toISOString() })
  } catch {
    return apiError("No se pudo registrar la aceptación del CLA.", 503)
  }
}
