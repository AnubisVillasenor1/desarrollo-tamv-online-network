/**
 * Skill Nanolize de Isabella: revisión estática de una reducción de código.
 *
 * No ejecuta nada. Compara referencia y candidato (tamaño, importaciones y
 * capacidades nuevas) y, si recibe un veredicto del arnés de línea de órdenes,
 * comprueba que corresponda a ese mismo contenido.
 */
import { makeResult, type TamvSkill } from "../contracts.ts";
import { analyzeCandidate, verdictMatches, type Verdict } from "../../nanolize/harness.ts";

export interface NanolizeSkillInput {
  baselineSource: string;
  candidateSource: string;
  verdict?: Verdict;
}

export type NanolizeSkillOutput = ReturnType<typeof analyzeCandidate> & { verdictBound: boolean };

export const nanolizeSkill: TamvSkill<NanolizeSkillInput, NanolizeSkillOutput> = {
  id: "skill.nanolize",
  name: "Nanolize — reducción de código verificada",
  version: "1.0.0",
  federation: "INFRASTRUCTURE",
  risk: "medium",
  description: "Analiza estáticamente una reducción de código y valida el veredicto atado a su huella.",
  canRun: (input) => input.baselineSource.trim().length > 0 && input.candidateSource.trim().length > 0,
  run: async (input) => {
    const analysis = analyzeCandidate(input.baselineSource, input.candidateSource);
    const verdictBound = input.verdict ? verdictMatches(input.verdict, input.candidateSource) : false;
    const verified = verdictBound && input.verdict?.status === "succeeded";
    const warnings = [
      ...(analysis.addedImports.length ? [`Importaciones nuevas: ${analysis.addedImports.join(", ")}.`] : []),
      ...(analysis.addedCapabilities.length ? [`Capacidades nuevas: ${analysis.addedCapabilities.join(", ")}.`] : []),
      ...(verified ? [] : ["La conducta no está verificada: ejecuta pnpm nanolize y revisa el resultado."]),
    ];
    return makeResult<NanolizeSkillOutput>({
      skillId: "skill.nanolize",
      status: verified ? "success" : "partial",
      summary: `Reducción aproximada: ${Math.round(analysis.tokens.reductionRatio * 100)} %. Veredicto de conducta ${verified ? "vinculado y superado" : "ausente o no superado"}.`,
      data: { ...analysis, verdictBound },
      evidence: [{ id: "nanolize-harness", source: "lib/nanolize/harness.ts", uri: "lib/nanolize/harness.ts", verified: true }],
      warnings,
      requiresHumanReview: !verified,
    });
  },
};
