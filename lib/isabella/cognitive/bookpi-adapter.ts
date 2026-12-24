import type { CognitiveDecisionRecord } from "./engine.ts";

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
