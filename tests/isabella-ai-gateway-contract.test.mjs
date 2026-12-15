import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("Isabella model ID is server-configurable with a preserved safe default", async () => {
  const agent = await source("lib/isabella-agent.ts");
  const env = await source(".env.example");
  assert.match(agent, /process\.env\.TAMV_ISABELLA_MODEL/);
  assert.match(agent, /openai\/gpt-5-mini/);
  assert.match(agent, /gateway\(ISABELLA_MODEL_ID\)/);
  assert.match(env, /^AI_GATEWAY_API_KEY=$/m);
  assert.match(env, /^TAMV_ISABELLA_MODEL=openai\/gpt-5-mini$/m);
  assert.doesNotMatch(env, /^AI_GATEWAY_API_KEY=sk-[^\s]+/m);
});

test("Isabella read-only tools can overlap without exceeding registered tool count", async () => {
  const agent = await source("lib/isabella-agent.ts");
  const tools = await source("lib/isabella-tools.ts");
  assert.match(agent, /toolCallConcurrency: 2/);
  assert.match(tools, /searchPublicTAMVMaterials/);
  assert.match(tools, /inspectPublicHCUMap/);
  assert.match(tools, /Read-only lexical search/);
  assert.match(tools, /Read-only inspection/);
});
