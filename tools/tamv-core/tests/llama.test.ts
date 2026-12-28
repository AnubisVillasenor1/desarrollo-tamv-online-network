import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { DecisionEngine, Ledger, LlamaDecisionProvider } from "../src/index.js";

test("integración: llama.cpp nativo (modelo de pesos aleatorios)", async () => {
  const model = process.env.TAMV_MODEL ?? join(mkdtempSync(join(tmpdir(), "tamv-")), "tiny.gguf");
  if (!process.env.TAMV_MODEL) execFileSync("python3", [resolve("scripts/make_test_model.py"), model]);
  await assert.rejects(LlamaDecisionProvider.load({ modelPath: model, expectedSha256: "0".repeat(64) }), { code: "MODEL_HASH_MISMATCH" });
  const provider = await LlamaDecisionProvider.load({ modelPath: model, contextSize: 2048 });
  try {
    const engine = new DecisionEngine(provider, new Ledger());
    const req = {
      requestId: "i", state: "El pago se cobró dos veces.",
      questions: {
        n: { type: "noul" as const, instructions: "¿Hay un cobro duplicado?" },
        c: { type: "choice" as const, instructions: "¿Área?", criteria: { cobros: "Cobros", otro: "Otra" } },
        s: { type: "score" as const, instructions: "¿Urgencia?", criteria: ["baja", "media", "alta"] },
      },
    };
    const [a, b] = await Promise.all([engine.decide(req), engine.decide(req)]); // concurrencia en cola
    assert.deepEqual(Object.keys(a.answers), ["n", "c", "s"]);
    assert.ok(a.answers.n && b.answers.n);
    await assert.rejects(engine.decide({ ...req, state: "palabra ".repeat(2000) })); // no recorta en silencio
  } finally {
    await provider.dispose();
  }
});
