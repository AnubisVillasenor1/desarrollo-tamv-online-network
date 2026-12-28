import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("Isabella uses a current Gateway foundation-model default without app-managed API keys", async () => {
  const agent = await source("lib/isabella-agent.ts");
  const env = await source(".env.example");
  const config = await source("lib/isabella/model/config.ts");
  assert.match(agent, /resolveIsabellaModelId\(process\.env\)/);
  assert.match(config, /env\.TAMV_ISABELLA_MODEL/);
  assert.match(config, /DEFAULT_ISABELLA_MODEL = "openai\/gpt-5\.4-mini"/);
  assert.match(agent, /gateway\(ISABELLA_MODEL_ID\)/);
  assert.match(env, /^TAMV_ISABELLA_MODEL=openai\/gpt-5\.4-mini$/m);
  // The template may only declare an empty placeholder; no app-managed key value is committed.
  assert.doesNotMatch(env, /^AI_GATEWAY_API_KEY=\S+/m);
  assert.doesNotMatch(env, /^VERCEL_OIDC_TOKEN=\S+/m);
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
