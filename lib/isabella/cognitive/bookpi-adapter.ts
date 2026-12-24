import type { CognitiveDecisionRecord } from "./engine.ts";

/** Backward-compatible API projection used by existing Isabella clients. */
export function cognitiveDecisionToBookpiEvidence(record: CognitiveDecisionRecord) {
  return {
    kind: "evidence" as const,
    ref: record.requestId,
    title: `Isabella cognitive decision ${record.errors.length ? "with-errors" : "ok"}`,
    status: (record.errors.length ? "failed" : "declared") as "failed" | "declared",
    actor: "isabella:cognitive-engine",
    metadata: {
      schema: record.schema,
      intent: record.intent,
      decisionHash: record.evidence.decisionHash,
      imageHashes: record.evidence.imageHashes,
      evidenceRefs: record.evidenceRefs,
      provider: record.provider,
      authorization: record.authorization,
      hasChoice: !!record.choice,
      hasNoul: !!record.noul,
      hasScore: !!record.score,
      errorCount: record.errors.length,
    },
  };
}

/**
 * Persistence projection for the strict BookPI evidence registry.
 * contentSha256 binds the record to the canonical cognitive decision hash.
 */
export function cognitiveDecisionToBookpiRegistryInput(record: CognitiveDecisionRecord) {
  return {
    id: `decision:${record.evidence.decisionHash}`,
    kind: "decision" as const,
    source: "tamv:isabella:cognitive-engine",
    title: `Isabella cognitive decision ${record.errors.length ? "with-errors" : "ok"}`,
    contentSha256: record.evidence.decisionHash,
    createdAt: record.at,
    metadata: {
      schema: record.schema,
      requestId: record.requestId,
      intent: record.intent,
      decisionHash: record.evidence.decisionHash,
      imageHashes: record.evidence.imageHashes,
      evidenceRefs: record.evidenceRefs,
      provider: record.provider,
      authorization: record.authorization,
      hasChoice: !!record.choice,
      hasNoul: !!record.noul,
      hasScore: !!record.score,
      errorCount: record.errors.length,
    },
  };
}
