import { z } from "zod"

import { evaluateIsabellaCeroV3 } from "@/lib/isabella/cero-v3-evaluator"
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http"
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const requestSchema = z.object({
  intent: z.string().trim().min(4).max(500),
  domain: z.enum(["DIGITAL_AI", "INTEGRATED_PAI", "DISTRIBUTED_PAI"]),
  sourceCode: z.string().min(1).max(20_000),
  dataSummary: z.string().trim().max(1_000).default(""),
  knowledgeReferences: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  xaiRationale: z.string().trim().min(20).max(800),
}).strict()

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403)

  const limited = await enforceReadOnlyRateLimit(request, {
    scope: "isabella-cero-v3-evaluate",
    limit: 12,
    windowMs: 60_000,
  })
  if (limited) return limited

  let body: unknown
  try {
    body = await readJsonBody(request, 24_000)
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400)
  }

  const parsed = requestSchema.safeParse(body)
  if (!parsed.success) return apiError("Revisa los campos y límites de la evaluación.", 422)

  try {
    const result = evaluateIsabellaCeroV3(parsed.data)
    return apiJson({ success: true, ...result })
  } catch {
    return apiError("No fue posible completar el análisis estático.", 400)
  }
}
