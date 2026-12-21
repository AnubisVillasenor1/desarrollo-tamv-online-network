import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { proposalEvidence, researchProposals } from "@/lib/db/schema"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { evidenceSchema } from "@/lib/validation"
import { and, desc, eq } from "drizzle-orm"

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const dynamic = "force-dynamic"

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v1-research-proposals-id-evidence-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para consultar las referencias.", 401)
  const { id: proposalId } = await context.params
  const [proposal] = await db
    .select({ id: researchProposals.id })
    .from(researchProposals)
    .where(and(eq(researchProposals.id, proposalId), eq(researchProposals.userId, session.user.id)))
    .limit(1)
  if (!proposal) return apiError("No se encontró la propuesta.", 404)

  const records = await db
    .select({
      id: proposalEvidence.id,
      label: proposalEvidence.label,
      kind: proposalEvidence.kind,
      url: proposalEvidence.url,
      description: proposalEvidence.description,
      license: proposalEvidence.license,
      version: proposalEvidence.version,
      visibility: proposalEvidence.visibility,
      verificationStatus: proposalEvidence.verificationStatus,
      createdAt: proposalEvidence.createdAt,
    })
    .from(proposalEvidence)
    .where(and(eq(proposalEvidence.proposalId, proposalId), eq(proposalEvidence.userId, session.user.id)))
    .orderBy(desc(proposalEvidence.version))

  return apiJson({ records, note: "Las referencias son metadatos declarados; su URL, autoría y licencia no se verifican automáticamente." })
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const limited = await enforcePublicRateLimit(request, { scope: "v1-research-proposals-id-evidence-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return apiError("Inicia sesión para adjuntar una referencia.", 401)
  const { id: proposalId } = await context.params

  let body: unknown
  try {
    body = await readJsonBody(request, 8_192)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }
  const parsed = evidenceSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa la etiqueta, el tipo y la URL de la referencia.", 400)

  // Lock the parent proposal so concurrent evidence writes cannot race the
  // editorial state check or allocate the same version number.
  const result = await db.transaction(async (transaction) => {
    const [proposal] = await transaction
      .select({ id: researchProposals.id, status: researchProposals.status })
      .from(researchProposals)
      .where(and(eq(researchProposals.id, proposalId), eq(researchProposals.userId, session.user.id)))
      .for("update")
      .limit(1)

    if (!proposal) return { error: "not_found" as const }
    if (["published", "withdrawn"].includes(proposal.status)) return { error: "closed" as const }

    const [lastEvidence] = await transaction
      .select({ version: proposalEvidence.version })
      .from(proposalEvidence)
      .where(and(eq(proposalEvidence.proposalId, proposalId), eq(proposalEvidence.userId, session.user.id)))
      .orderBy(desc(proposalEvidence.version))
      .limit(1)

    const [evidence] = await transaction
      .insert(proposalEvidence)
      .values({
        id: crypto.randomUUID(),
        userId: session.user.id,
        proposalId,
        label: parsed.data.label,
        kind: parsed.data.kind,
        url: parsed.data.url,
        description: parsed.data.description || null,
        license: parsed.data.license || null,
        version: (lastEvidence?.version ?? 0) + 1,
        visibility: "private",
        verificationStatus: "unverified",
      })
      .returning({
        id: proposalEvidence.id,
        label: proposalEvidence.label,
        url: proposalEvidence.url,
        version: proposalEvidence.version,
        verificationStatus: proposalEvidence.verificationStatus,
      })

    return { evidence }
  })

  if ("error" in result) {
    if (result.error === "not_found") return apiError("No se encontró la propuesta.", 404)
    return apiError("Esta propuesta ya no admite nuevas referencias.", 409)
  }

  return apiJson({
    evidence: result.evidence,
    note: "La referencia se guarda en privado. No se descarga ni se verifica automáticamente.",
  }, 201)
}
