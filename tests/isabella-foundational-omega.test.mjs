import test from "node:test";
import assert from "node:assert/strict";

import { createFoundationalLLM } from "../lib/isabella/foundational-omega.ts";

test("foundational omega usa adapter externo solo con consentimiento explícito", async () => {
  let calls = 0;
  const llm = createFoundationalLLM({
    gateway: { id: "gw", external: true, async generate() { calls++; return "externo"; } },
    local: { async generate() { return "local"; } },
  });

  const blocked = await llm.generate({ input: "hola", systemPrompt: "sistema", allowExternal: false });
  assert.equal(blocked.engine, "sovereign-fallback");
  assert.equal(calls, 0);
  assert.equal(blocked.attempts[0].reason, "EXTERNAL_NOT_AUTHORIZED");

  const allowed = await llm.generate({ input: "hola", systemPrompt: "sistema", allowExternal: true });
  assert.equal(allowed.engine, "foundational");
  assert.equal(allowed.modelId, "gw");
  assert.equal(calls, 1);
});

test("foundational omega hace fallback local cuando gateway falla", async () => {
  const llm = createFoundationalLLM({
    gateway: { id: "gw", external: true, async generate() { throw new Error("TIMEOUT"); } },
    local: { async generate() { return "respuesta local"; } },
  });
  const result = await llm.generate({ input: "estado", systemPrompt: "sistema", allowExternal: true });
  assert.equal(result.engine, "sovereign-fallback");
  assert.equal(result.text, "respuesta local");
  assert.deepEqual(result.attempts.map((a) => a.stage), ["gateway", "local"]);
});
