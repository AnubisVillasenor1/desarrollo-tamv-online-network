import type { CognitiveDecisionRecord } from "./engine.ts";

/**
 * Produce a BookPI registry-compatible evidence record from a deterministic
 * cognitive decision. The registry computes the canonical record digest;
 * contentSha256 binds the evidence to the decision's canonical hash.
 */
export function cognitiveDecisionToBookpiEvidence(record: CognitiveDecisionRecord) {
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
