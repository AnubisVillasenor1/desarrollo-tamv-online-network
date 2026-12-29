import { answerQuestion } from "../lib/isabella/answer.ts";
import { getIsabellaWiringStatus, orchestrateIsabella } from "../lib/isabella/orchestrator.ts";
import { loadCorpus } from "../lib/isabella/api.ts";

async function main() {
  const corpus = loadCorpus();
  const wiring = getIsabellaWiringStatus({ corpus });
  const orch = await orchestrateIsabella({ message: "¿Qué es TAMV y cómo funciona Isabella?" }, { corpus });
  const answer = answerQuestion(corpus, "¿Qué es TAMV?");
  const result = {
    ok: true,
    corpus: { docs: corpus.documents.length, sha256: corpus.sha256 },
    wiring: { status: wiring.status, connected: wiring.connections.corpus.connected },
    orchestration: { status: orch.status, traceId: orch.traceId, hasComposition: Boolean(orch.composition) },
    answer: { confidence: answer.confidence, sources: answer.sources.length },
  };
  console.log(JSON.stringify(result, null, 2));
  if (!corpus.documents.length) throw new Error("CORPUS_EMPTY");
  if (!orch.traceId) throw new Error("ORCH_MISSING_TRACE");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
