import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { DecisionEngine, Ledger, LlamaDecisionProvider } from "./index.js";

const { values } = parseArgs({ options: { model: { type: "string" }, request: { type: "string" }, ledger: { type: "string", default: "bookpi.jsonl" } } });
if (!values.model || !values.request) {
  console.error("Uso: npm run decide -- --model modelo.gguf --request examples/ticket.json");
  process.exit(2);
}
const provider = await LlamaDecisionProvider.load({ modelPath: values.model });
try {
  const engine = new DecisionEngine(provider, new Ledger(values.ledger));
  console.log(JSON.stringify(await engine.decide(JSON.parse(readFileSync(values.request, "utf8"))), null, 2));
} finally {
  await provider.dispose();
}
