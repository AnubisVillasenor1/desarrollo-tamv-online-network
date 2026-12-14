import { z } from "zod";

import { auditCodeWithAST } from "@/lib/isabella/static-audit";
import { apiError, apiJson, isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Auditoría estática de código candidato con el AST de TypeScript.
 *
 * No ejecuta, importa ni persiste el código recibido, y no afirma seguridad en
 * tiempo de ejecución: sólo informa si las reglas de tamv-static-audit
 * coinciden. Mismo origen, cuerpo acotado y límite de tasa por IP.
 */
const auditSchema = z.object({
  code: z.string().min(1).max(65_536),
  fileName: z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9._/-]+$/u).optional(),
}).strict();

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return apiError("Origen no autorizado.", 403);

  const limited = await enforceReadOnlyRateLimit(request, { scope: "isabella-svp-audit", limit: 20, windowMs: 60_000 });
  if (limited) return limited;

  let body: unknown;
  try {
    body = await readJsonBody(request, 70_000);
  } catch (error) {
    return apiError(error instanceof RequestBodyError ? error.message : "Solicitud no válida.", 400);
  }
  const parsed = auditSchema.safeParse(body);
  if (!parsed.success) {
    return apiError("Solicitud no válida: se requiere 'code' (1–65536 caracteres) y un 'fileName' opcional.", 422);
  }

  const report = auditCodeWithAST(parsed.data.code, parsed.data.fileName ?? "candidate-skill.ts");
  return apiJson({
    success: true,
    data: {
      skill: report.skill,
      verdict: report.verdict,
      fileName: report.fileName,
      sourceHash: report.sourceHash,
      violations: report.violations,
      executed: false,
      persisted: false,
      note: "Auditoría estática AST. Un PASS sólo indica que estas reglas no coincidieron; no certifica seguridad en ejecución.",
    },
  });
}
