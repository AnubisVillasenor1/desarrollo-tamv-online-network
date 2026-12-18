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
const f5ChatRoute = read("app/api/v1/federation/isabella/chat/route.ts");
const pollingRoute = read("app/api/v1/federation/jobs/[jobId]/route.ts");
const genericJobsRoute = read("app/api/v1/federation/jobs/route.ts");
const agent = read("services/federation-node/src/agent.mjs");
const compose = read("docker-compose.federation.yml");
const envExample = read(".env.example");

test("el perfil operacional declara las siete federaciones del canon TAMV v2", () => {
  for (const [code, name] of [
    ["F1", "Identidad y Soberanía"],
    ["F2", "Gobernanza y Políticas"],
    ["F3", "Cómputo e Infraestructura"],
    ["F4", "Conocimiento y Memoria"],
    ["F5", "Sistemas Cognitivos"],
    ["F6", "Red y Economía"],
    ["F7", "Aplicaciones e Interacción"],
  ]) {
    assert.match(runtime, new RegExp('code: "' + code + '"'));
    assert.ok(runtime.includes('name: "' + name + '"'), "falta el nombre canónico " + name);
    assert.ok(migration.includes("'" + code + "', '" + name + "'"), "falta el dominio SQL " + code);
  }
  assert.match(migration, /tamv-hepta-operational-v2/);
});

test("PostgreSQL persiste nodos, nonces anti-replay, cola de tareas y evidencia append-only", () => {
  for (const table of [
    "tamv_federation_nodes",
    "tamv_federation_node_nonces",
    "tamv_federation_jobs",
    "tamv_federation_event_heads",
    "tamv_federation_events",
  ]) assert.match(migration, new RegExp("CREATE TABLE IF NOT EXISTS public\\." + table));
  assert.match(migration, /FORCE ROW LEVEL SECURITY/);
  assert.doesNotMatch(migration, /allowed_tasks text\[\]/);
  assert.match(capabilityMigration, /ADD COLUMN IF NOT EXISTS allowed_tasks text\[\]/);
  assert.match(capabilityMigration, /tamv_federation_nodes_allowed_tasks_whitelist/);
  assert.match(capabilityMigration, /tamv_federation_nodes_knowledge_f4/);
  assert.match(capabilityMigration, /tamv_federation_nodes_isabella_f5/);
  assert.match(capabilityMigration, /tamv_federation_jobs_knowledge_f4/);
  assert.match(capabilityMigration, /tamv_federation_jobs_isabella_f5/);
  assert.match(migration, /app\.tamv_federation_code/);
  assert.match(migration, /BEFORE UPDATE OR DELETE ON public\.tamv_federation_events/);
  assert.match(migration, /BEFORE TRUNCATE ON public\.tamv_federation_events/);
});

test("los trabajos se reclaman con bloqueo concurrente, lease y filtro de capacidades del nodo", () => {
  assert.match(runtime, /FOR UPDATE SKIP LOCKED/);
  assert.match(runtime, /lease_expires_at = clock_timestamp\(\) \+ interval '90 seconds'/);
  assert.match(runtime, /task_type = ANY\(\$3::text\[\]\)/);
  assert.match(runtime, /NODE_REQUEST_REPLAYED/);
  assert.match(runtime, /FEDERATION_JOB_LEASE_MISMATCH/);
  assert.match(runtime, /FEDERATION_JOB_LEASE_EXPIRED/);
  assert.match(runtime, /job\.retry_scheduled/);
  assert.match(runtime, /job\.dead_letter/);
});

test("los ejecutores de conocimiento e Isabella quedan ligados a F4 y F5", () => {
  assert.match(runtime, /FEDERATION_TASK_WRONG_DOMAIN/);
  assert.match(runtime, /knowledge\.lookup sólo puede ejecutarse en F4/);
  assert.match(runtime, /isabella\.inference sólo puede ejecutarse en F5/);
});

test("el estado global comprueba cobertura viva de cada federación, no solo el total de nodos", () => {
  assert.match(statusRoute, /missingLiveFederations/);
  assert.match(statusRoute, /\.filter\(\(item\) => Number\(item\.liveNodes/);
  assert.match(statusRoute, /allFederationsLive/);
  assert.match(statusRoute, /federations\.length === 7/);
  assert.match(runtime, /setDomainScope\(client, "\*"\)/);
});

test("la ruta de Isabella exige consentimiento y M.U.O. antes de crear un trabajo F5", () => {
  assert.match(f5ChatRoute, /consent_granted: z\.literal\(true\)/);
  assert.match(f5ChatRoute, /accountPolicyConsents/);
  assert.match(f5ChatRoute, /adjudicateMuoTamv/);
  assert.match(f5ChatRoute, /requestedAction: "draft"/);
  assert.match(f5ChatRoute, /federationCode: "F5"/);
  assert.match(f5ChatRoute, /taskType: "isabella\.inference"/);
});

test("el endpoint genérico de administración no permite saltar la compuerta F5 de Isabella", () => {
  assert.match(genericJobsRoute, /runtime\.health/);
  assert.match(genericJobsRoute, /federation\.echo/);
  assert.doesNotMatch(genericJobsRoute, /isabella\.inference/);
});

test("la consulta del trabajo aplica propietario o admin y nunca expone el payload original", () => {
  assert.match(pollingRoute, /requested_by !== session\.user\.id && role !== "admin"/);
  assert.match(pollingRoute, /set_config\('app\.tamv_federation_code', '\*', true\)/);
  assert.match(pollingRoute, /result: row\.status === "succeeded" \? row\.result : null/);
  assert.doesNotMatch(pollingRoute, /SELECT[^;]*payload/s);
});

test("el nodo F5 usa Gateway fijo, modelo explícito y no acepta URL del payload", () => {
  assert.match(agent, /https:\/\/ai-gateway\.vercel\.sh\/v1\/chat\/completions/);
  assert.match(agent, /TAMV_ISABELLA_EXECUTOR_MODEL/);
  assert.match(agent, /TAMV_ISABELLA_EXECUTOR_TOKEN/);
  assert.match(agent, /buildIsabellaPrompt\(payload\)/);
  assert.doesNotMatch(agent, /payload\.url/);
  assert.match(envExample, /TAMV_ISABELLA_EXECUTOR_MODEL=/);
});

test("el overlay Compose crea siete instancias lógicas con identidad y montaje privado por nodo", () => {
  for (const code of ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]) {
    assert.ok(compose.includes("TAMV_FEDERATION_CODE: " + code));
    assert.ok(compose.includes("tamv-node-" + code.toLowerCase()));
  }
  assert.match(compose, /read_only: true/);
  assert.match(compose, /cap_drop: \[ALL\]/);
  assert.match(compose, /no-new-privileges:true/);
  assert.match(compose, /federation-egress/);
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

test("la respuesta 202 del chat federado usa el sobre { success, data } que consume la consola", () => {
  const console_ = read("components/isabella/isabella-console.tsx");
  assert.match(console_, /record\.data\?\.status === "queued"/);
  assert.match(console_, /record\.data\.pollUrl/);
  assert.match(f5ChatRoute, /success: true,\s*\n\s*data: \{\s*\n\s*status: "queued",/);
  assert.match(f5ChatRoute, /pollUrl: "\/api\/v1\/federation\/jobs\/" \+ queued\.jobId/);
});
