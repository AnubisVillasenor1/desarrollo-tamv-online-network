/**
 * Skills de Isabella expuestas en la capa nativa de TAMV.
 *
 * Envuelven motores deterministas ya probados (`lib/isabella/*`) con el
 * contrato de evidencia, riesgo y auditoría de `lib/skills`. No añaden red ni
 * modelos externos.
 */
import { makeResult, type SkillContext, type SkillEvidence, type TamvSkill } from "../contracts.ts";
import { searchCorpus } from "../../isabella/orion.ts";
import { synthesize } from "../../isabella/sophia.ts";
import { simulate, validateArgusInput } from "../../isabella/argus.ts";
import { buildMemoryEntry, validateMemoryEvent } from "../../isabella/mnemos.ts";
import { evaluateAction } from "../../isabella/lumen.ts";
import type {
  ArgusInput,
  ArgusOutput,
  Corpus,
  LumenOutput,
  MemoryEvent,
  MnemosOutput,
  OrionOutput,
  PolicyContext,
  SophiaInput,
  SophiaOutput,
} from "../../isabella/types.ts";

const codeEvidence = (id: string, source: string): SkillEvidence => ({
  id,
  source,
  uri: source,
  verified: true,
});

export interface OrionSkillInput {
  corpus: Corpus;
  query: string;
  scopes?: string[];
  limit?: number;
}

export const orionSkill: TamvSkill<OrionSkillInput, OrionOutput> = {
  id: "skill.orion",
  name: "ORION — arqueología cognitiva",
  version: "1.0.0",
  federation: "ARCHIVE",
  risk: "medium",
  description:
    "Recupera artefactos exclusivamente del corpus local y declara los términos que no cubre.",
  canRun: (input) => input.query.trim().length >= 2 && input.corpus.documents.length > 0,
  run: async (input, _context: SkillContext) => {
    const data = searchCorpus(input.corpus, input);
    const evidence = data.artifacts
      .filter(artifact => artifact.verified && data.provenance.sources.some(source => source.path === artifact.source))
      .map((artifact) => ({
        id: artifact.artifactId,
        source: artifact.source,
        uri: artifact.source,
        excerpt: artifact.summary,
        verified: true,
      }));

    if (data.artifacts.length === 0) {
      return makeResult<OrionOutput>({
        skillId: "skill.orion",
        status: "blocked",
        summary: "El corpus no contiene artefactos para la consulta; no se inventa evidencia.",
        data,
        evidence: [],
        warnings: ["Amplía la consulta o indexa nuevas fuentes antes de concluir."],
        requiresHumanReview: false,
      });
    }

    return makeResult<OrionOutput>({
      skillId: "skill.orion",
      status: data.gaps.some((gap) => gap.kind === "low_confidence") ? "partial" : "success",
      summary: `${data.artifacts.length} artefacto(s) recuperados de ${data.searchedDocuments} documento(s); ${data.gaps.length} vacío(s) declarados.`,
      data,
      evidence: [...evidence, codeEvidence("orion-corpus", "data/isabella/corpus.json")],
      warnings: data.gaps.map((gap) => gap.detail),
      requiresHumanReview: false,
    });
  },
};

export const sophiaSkill: TamvSkill<SophiaInput, SophiaOutput> = {
  id: "skill.sophia",
  name: "SOPHIA — síntesis investigativa",
  version: "1.0.0",
  federation: "EDUCATION",
  risk: "medium",
  description:
    "Sintetiza de forma extractiva, separa hecho, interpretación y especulación, y cita cada oración.",
  canRun: (input) => input.request.trim().length >= 3 && input.sources.length > 0,
  run: async (input, _context: SkillContext) => {
    const data = synthesize(input);
    const evidence = data.references
      .filter((reference) => reference.verified)
      .map((reference) => ({
        id: reference.id,
        source: reference.path ?? reference.url ?? reference.title,
        uri: reference.url ?? reference.path,
        verified: true,
      }));
    const needsReview = data.synthesis.speculation.length > 0 || data.references.every((reference) => !reference.verified);

    return makeResult<SophiaOutput>({
      skillId: "skill.sophia",
      status: needsReview ? "partial" : "success",
      summary: `${data.synthesis.findings.length} hallazgo(s), ${data.synthesis.interpretations.length} interpretación(es), ${data.synthesis.speculation.length} material(es) sin verificar.`,
      data,
      evidence,
      warnings: data.synthesis.limitations,
      requiresHumanReview: needsReview,
    });
  },
};

export const argusSkill: TamvSkill<ArgusInput, ArgusOutput> = {
  id: "skill.argus",
  name: "ARGUS — simulación de impacto",
  version: "1.0.0",
  federation: "TERRITORY",
  risk: "high",
  description:
    "Ordena riesgos y escenarios con un modelo heurístico declarado; aconseja, no ejecuta.",
  canRun: (input) => validateArgusInput(input).length === 0,
  run: async (input, _context: SkillContext) => {
    const data = simulate(input);
    return makeResult<ArgusOutput>({
      skillId: "skill.argus",
      status: "success",
      summary: `Riesgo máximo ${data.riskProfile.maxBand}; ${data.recommendations.length} recomendación(es) prudenciales.`,
      data,
      evidence: [codeEvidence("argus-model", "lib/isabella/argus.ts")],
      warnings: data.limits,
      requiresHumanReview: true,
    });
  },
};

export const mnemosSkill: TamvSkill<MemoryEvent, MnemosOutput> = {
  id: "skill.mnemos",
  name: "MNEMOS — memoria civilizatoria",
  version: "1.0.0",
  federation: "ARCHIVE",
  risk: "high",
  description:
    "Construye una entrada canónica con hash, evidencia y grafo de trazabilidad, o rechaza el registro.",
  canRun: (input) => validateMemoryEvent(input).length === 0,
  run: async (input, context: SkillContext) => {
    const data = buildMemoryEntry(input, context.clock ? context.clock() : new Date());
    const verified = input.evidence.filter((item) => item.verified);
    return makeResult<MnemosOutput>({
      skillId: "skill.mnemos",
      status: verified.length === input.evidence.length ? "success" : "partial",
      summary: `Registro ${data.recordId} con ${input.evidence.length} evidencia(s); retención ${input.retention}.`,
      data,
      evidence: verified.map((item) => ({
        id: item.id,
        source: item.source,
        uri: item.uri,
        excerpt: item.excerpt,
        verified: true,
      })),
      warnings: [
        "La memoria en proceso es efímera; la durabilidad fuerte corresponde a MSR/BookPI.",
        ...(verified.length === input.evidence.length ? [] : ["Parte de la evidencia no está verificada."]),
      ],
      requiresHumanReview: true,
    });
  },
};

export interface LumenSkillInput {
  action: unknown;
  policy?: PolicyContext;
}

export const lumenSkill: TamvSkill<LumenSkillInput, LumenOutput> = {
  id: "skill.lumen",
  name: "LUMEN — gobernanza constitucional",
  version: "1.0.0",
  federation: "ETHICS",
  risk: "critical",
  description:
    "Evalúa una acción contra la allowlist, el consentimiento y los límites de riesgo con lógica fail-closed.",
  canRun: () => true,
  run: async (input, context: SkillContext) => {
    const data = evaluateAction(input.action, input.policy, context.clock ? context.clock() : new Date());
    return makeResult<LumenOutput>({
      skillId: "skill.lumen",
      status: data.decision === "block" ? "blocked" : data.decision === "permit" ? "success" : "escalated",
      summary: `Decisión ${data.decision}: ${data.rationale}`,
      data,
      evidence: [codeEvidence("lumen-policy", "lib/isabella/lumen.ts")],
      warnings: data.requiresHumanReview ? ["La acción requiere revisión humana antes de ejecutarse."] : [],
      requiresHumanReview: true,
    });
  },
};
