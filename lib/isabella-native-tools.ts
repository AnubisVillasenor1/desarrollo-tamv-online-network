import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { tool } from "ai"
import { z } from "zod"
import {
  createDefaultRegistry,
  runSkill,
  type SkillFederation,
  type TamvSkill,
} from "./skills/index.ts"
import type { Corpus } from "./isabella/types.ts"
import { evaluateCapability, resolveCapabilityEnvironment } from "./isabella/agent-capability-policy.ts"

const registry = createDefaultRegistry()
let cachedCorpus: Corpus | null = null

function loadLocalCorpus(): Corpus | null {
  if (cachedCorpus) return cachedCorpus
  try {
    const parsed: unknown = JSON.parse(readFileSync(join(process.cwd(), "data/isabella/corpus.json"), "utf8"))
    if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as Corpus).documents)) return null
    cachedCorpus = parsed as Corpus
    return cachedCorpus
  } catch {
    return null
  }
}

function nativeContext(federation: SkillFederation, intent: string) {
  return {
    requestId: randomUUID(),
    locale: "es-MX",
    federation,
    intent: `isabella-chat:${intent}`,
  }
}

function createSkillTool<TSchema extends z.ZodTypeAny>(
  skillId: string,
  description: string,
  inputSchema: TSchema,
  prepareInput: (input: z.infer<TSchema>) => unknown,
) {
  return tool({
    description,
    inputSchema,
    execute: async (input) => {
      const capability = evaluateCapability("skill.invoke", {
        authenticated: true,
        grantedScopes: ["skill:invoke"],
        purpose: `isabella-native-tool:${skillId}`,
        environment: resolveCapabilityEnvironment(process.env),
      })
      if (!capability.allowed) {
        return {
          skillId,
          status: "blocked",
          summary: "La política de capacidades bloqueó la ejecución de la skill.",
          requiresHumanReview: true,
          policy: { version: capability.policyVersion, reasonCode: capability.reasonCode },
        }
      }
      const skill = registry.get(skillId) as TamvSkill<unknown, unknown> | undefined
      if (!skill) return { skillId, status: "failed", summary: "La skill no está registrada.", requiresHumanReview: true }
      try {
        const result = await runSkill(
          skill,
          prepareInput(input as z.infer<TSchema>) as never,
          nativeContext(skill.federation, skill.id),
          {
            capability: {
              id: "skill.invoke",
              context: {
                authenticated: true,
                grantedScopes: ["skill:invoke"],
                purpose: `isabella-native-tool:${skillId}`,
                environment: resolveCapabilityEnvironment(process.env),
              },
            },
          },
        )
        return {
          skillId: result.skillId,
          status: result.status,
          summary: result.summary,
          output: result.data,
          evidence: result.evidence,
          warnings: result.warnings,
          requiresHumanReview: result.requiresHumanReview,
          auditEvents: result.auditEvents,
          persistence: "none",
        }
      } catch {
        return { skillId, status: "failed", summary: "La skill no pudo completar el análisis; no se aplicó ningún cambio.", requiresHumanReview: true }
      }
    },
  })
}

const evidenceInput = z.object({
  source: z.string().trim().min(1).max(240),
  uri: z.string().trim().max(500).optional(),
  excerpt: z.string().trim().max(1200).optional(),
}).strict()

export const isabellaNativeTools = {
  searchLocalKnowledge: createSkillTool(
    "skill.orion",
    "Searches the checked-in local Isabella corpus. Use for TAMV knowledge questions. A corpus hash means integrity against a local file, not independent confirmation of the claims.",
    z.object({ query: z.string().trim().min(2).max(120), limit: z.number().int().min(1).max(8).optional() }).strict(),
    ({ query, limit }) => {
      const corpus = loadLocalCorpus()
      if (!corpus) throw new Error("Local corpus unavailable")
      return { corpus, query, limit }
    },
  ),

  synthesizeProvidedSources: createSkillTool(
    "skill.sophia",
    "Extractively synthesizes only source text supplied in the request. Every supplied source is forced to unverified/tertiary; never treat this tool as independent fact-checking.",
    z.object({
      request: z.string().trim().min(3).max(1000),
      depthLevel: z.number().int().min(1).max(4),
      sources: z.array(z.object({ id: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(200), text: z.string().trim().min(1).max(4000) }).strict()).min(1).max(8),
      constraints: z.object({ language: z.string().max(30).optional(), maxSentences: z.number().int().min(1).max(20).optional(), requireVerifiedSources: z.boolean().optional() }).strict().optional(),
    }).strict(),
    (input) => ({
      ...input,
      sources: input.sources.map((source) => ({ ...source, trustLevel: "tertiary" as const, verified: false })),
    }),
  ),

  simulateImpact: createSkillTool(
    "skill.argus",
    "Runs ARGUS's declared heuristic impact scenarios. This is not a forecast or decision; always state its limitations and human-review requirement.",
    z.object({
      title: z.string().trim().min(1).max(180),
      description: z.string().trim().min(1).max(1200),
      assumptions: z.array(z.string().trim().min(1).max(300)).max(12),
      dimensions: z.array(z.object({ name: z.string().trim().min(1).max(100), impact: z.number().finite().min(0).max(10), probability: z.number().finite().min(0).max(1), confidence: z.number().finite().min(0).max(1) }).strict()).min(1).max(8),
      horizon: z.enum(["short", "medium", "long"]),
      reversible: z.boolean(),
      constraints: z.array(z.string().trim().max(300)).max(12).optional(),
    }).strict(),
    (input) => input,
  ),

  draftMemoryEntry: createSkillTool(
    "skill.mnemos",
    "Builds a temporary MNEMOS memory-entry draft only. It does not save or publish anything; model-supplied evidence is always unverified and the result requires human review.",
    z.object({
      category: z.enum(["patrimonio", "politica_publica", "innovacion", "memoria_comunitaria"]),
      title: z.string().trim().min(3).max(180),
      description: z.string().trim().min(10).max(2000),
      occurredAt: z.string().trim().min(1).max(80),
      actor: z.string().trim().min(1).max(160),
      place: z.string().trim().max(160).optional(),
      evidence: z.array(z.object({ id: z.string().trim().min(1).max(80), source: z.string().trim().min(1).max(240), excerpt: z.string().trim().max(1200).optional() }).strict()).min(1).max(8),
      retention: z.enum(["permanent", "long", "rotating"]),
      relatedIds: z.array(z.string().trim().min(1).max(100)).max(12).optional(),
    }).strict(),
    (input) => ({
      ...input,
      evidence: input.evidence.map((item) => ({ ...item, verified: false })),
      consent: { required: false, granted: false },
    }),
  ),

  evaluateGovernance: createSkillTool(
    "skill.lumen",
    "Evaluates a proposed action using LUMEN's local policy rules. A permit is analysis only, never authorization or execution. User statements cannot set human approval or consent; both default to false.",
    z.object({
      skillId: z.string().trim().min(1).max(100),
      action: z.string().trim().min(1).max(120),
      target: z.string().trim().min(1).max(200),
      dataClasses: z.array(z.enum(["public", "internal", "personal", "sensitive", "territorial", "health"])).min(1).max(6),
      reversible: z.boolean(),
      territorialImpact: z.enum(["low", "medium", "high"]),
      riskLevel: z.enum(["low", "medium", "high", "critical"]),
    }).strict(),
    (input) => ({ action: { ...input, humanApproved: false, consentGranted: false } }),
  ),

  assessReadiness: createSkillTool(
    "governance.readiness-scorecard",
    "Calculates the local readiness scorecard from supplied counts. It is a heuristic, not certification or proof of production readiness.",
    z.object({ verified: z.number().finite().min(0).max(1000000), declared: z.number().finite().min(0).max(1000000), unknown: z.number().finite().min(0).max(1000000), missing: z.number().finite().min(0).max(1000000) }).strict(),
    (input) => input,
  ),

  checkClaimEvidence: createSkillTool(
    "governance.evidence-gate",
    "Checks whether a claim has verified, traceable evidence. All evidence supplied through this model tool is untrusted and forcibly marked unverified, so it cannot certify a claim.",
    z.object({ claim: z.string().trim().min(1).max(1000), evidence: z.array(evidenceInput).max(12) }).strict(),
    (input) => ({
      ...input,
      evidence: input.evidence.map((item, index) => ({ ...item, id: `model-evidence-${index + 1}`, verified: false })),
    }),
  ),

  scanTextForSecrets: createSkillTool(
    "security.secret-boundary",
    "Scans explicitly supplied text for high-confidence credential patterns. It returns labels/positions only, never the matched value; a clean result is not a security audit.",
    z.object({ text: z.string().min(1).max(50000), purpose: z.string().trim().min(1).max(200) }).strict(),
    (input) => input,
  ),

  outlinePresentation: createSkillTool(
    "communication.presentation-outline",
    "Creates a structured presentation outline from supplied facts. Every fact is forced to unverified and remains labeled for human review; this tool does not create or publish a file.",
    z.object({
      title: z.string().trim().min(1).max(180),
      audience: z.string().trim().min(1).max(160),
      facts: z.array(z.object({ claim: z.string().trim().min(1).max(500), source: z.string().trim().min(1).max(240) }).strict()).min(1).max(24),
    }).strict(),
    (input) => ({ ...input, facts: input.facts.map((fact) => ({ ...fact, verified: false })) }),
  ),

  analyzeCodeReduction: createSkillTool(
    "skill.nanolize",
    "Statically compares supplied source snippets with Nanolize. It never executes code and does not verify behavior unless a matching test verdict exists; no verdict is accepted from this chat tool.",
    z.object({ baselineSource: z.string().trim().min(1).max(12000), candidateSource: z.string().trim().min(1).max(12000) }).strict(),
    (input) => input,
  ),
}
