import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

const migration = read("migrations/0047_tamv_heptafederation_runtime.sql");
const capabilityMigration = read("migrations/0049_tamv_federation_node_capabilities.sql");
const runtime = read("lib/federation/heptafederation-runtime.ts");
const statusRoute = read("app/api/v1/federation/status/route.ts");
const agent = read("services/federation-node/src/agent.mjs");
const compose = read("docker-compose.federation.yml");

test("la migración 0049 añade allowed_tasks con whitelist por federación", () => {
  assert.doesNotMatch(migration, /allowed_tasks text\[\]/);
  assert.match(capabilityMigration, /ADD COLUMN IF NOT EXISTS allowed_tasks text\[\]/);
  assert.match(capabilityMigration, /tamv_federation_nodes_allowed_tasks_whitelist/);
  assert.match(capabilityMigration, /tamv_federation_nodes_knowledge_f4/);
  assert.match(capabilityMigration, /tamv_federation_nodes_isabella_f5/);
  assert.match(capabilityMigration, /tamv_federation_jobs_knowledge_f4/);
  assert.match(capabilityMigration, /tamv_federation_jobs_isabella_f5/);
});

test("los ejecutores de conocimiento e Isabella quedan ligados a F4 y F5", () => {
  assert.match(runtime, /FEDERATION_TASK_WRONG_DOMAIN/);
  assert.match(runtime, /knowledge\.lookup sólo puede ejecutarse en F4/);
  assert.match(runtime, /isabella\.inference sólo puede ejecutarse en F5/);
});

test("el estado global exige exactamente siete federaciones", () => {
  assert.match(statusRoute, /federations\.length === 7/);
});

test("las capacidades de nodo las fija admin y un heartbeat no puede elevar privilegios", () => {
  const registrationRoute = read("app/api/v1/federation/nodes/route.ts");
  const heartbeatRoute = read("app/api/v1/federation/nodes/heartbeat/route.ts");
  assert.match(registrationRoute, /allowedTasks: z\.array/);
  assert.match(registrationRoute, /allowedTasks: parsed\.data\.allowedTasks/);
  assert.match(runtime, /NODE_TASK_CAPABILITY_ESCALATION/);
  assert.match(runtime, /allowed_tasks/);
  assert.match(heartbeatRoute, /authenticated\.node\.allowedTasks\.includes/);
});

test("los secretos de cada executor sólo se inyectan en su federación", () => {
  const f4 = compose.split("tamv-node-f4:")[1]?.split("tamv-node-f5:")[0] ?? "";
  const f5 = compose.split("tamv-node-f5:")[1]?.split("tamv-node-f6:")[0] ?? "";
  const f3 = compose.split("tamv-node-f3:")[1]?.split("tamv-node-f4:")[0] ?? "";
  assert.match(f4, /TAMV_KNOWLEDGE_EXECUTOR_TOKEN/);
  assert.doesNotMatch(f4, /TAMV_ISABELLA_EXECUTOR_TOKEN/);
  assert.match(f5, /TAMV_ISABELLA_EXECUTOR_TOKEN/);
  assert.doesNotMatch(f3, /TAMV_ISABELLA_EXECUTOR_TOKEN|TAMV_KNOWLEDGE_EXECUTOR_TOKEN/);
});

test("la respuesta vacía del claim es null y no se procesa como trabajo", () => {
  assert.match(agent, /hasOwnProperty\.call\(data, "data"\)\) return data\.data/);
});
