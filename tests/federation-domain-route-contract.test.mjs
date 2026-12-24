import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFederationRegistry } from "../lib/federation/canonical-registry.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const registry = parseFederationRegistry(JSON.parse(read("config/federations/registry.v2.json")));
const route = read("app/api/v1/federation/domains/[code]/operations/route.ts");
const operations = read("lib/federation/domain-operations.ts");
const runtime = read("lib/federation/heptafederation-runtime.ts");
const verifyRoute = read("app/api/v1/federation/domains/[code]/audit/verify/route.ts");
const eventLedger = read("lib/federation/event-ledger.ts");

test("el contrato operativo F1-F7 está registrado y limitado a sesión autenticada", () => {
  const contract = registry.sharedContracts.routes.find((item) =>
    item.method === "POST" && item.path === "/api/v1/federation/domains/{code}/operations");
  assert.ok(contract);
  assert.deepEqual(contract.appliesTo, ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
  assert.equal(contract.auth, "authenticated-session");
  assert.match(route, /requireFederationSession\(request\)/);
  assert.match(route, /enforceReadOnlyRateLimit/);
  assert.match(route, /readFederationJson\(request, 16 \* 1024\)/);
  assert.match(route, /FEDERATION_NO_STORE/);
  assert.match(route, /actorRole: actor\.role/);
  assert.match(route, /recordFederationDomainOperation/);
  assert.match(route, /auditReceipt/);
});

test("cada dominio tiene una operación explícita y F5 conserva la compuerta gobernada", () => {
  for (const operation of [
    "credential.inspect", "policy.evaluate", "compute.plan", "knowledge.digest",
    "inference.enqueue", "economy.quote", "interaction.validate",
  ]) assert.ok(operations.includes(operation), "falta operación " + operation);
  assert.match(operations, /F5_GOVERNED_ROUTE_REQUIRED/);
  assert.match(operations, /consentimiento y M\.U\.O\./);
  assert.match(operations, /failClosed: true/);
  assert.match(operations, /settlementCreated: false/);
  assert.match(runtime, /domain\.operation\.completed/);
  assert.match(runtime, /domain\.operation\.rejected/);
  assert.match(route, /outcome: "rejected"/);
  assert.match(runtime, /rawPayloadStored: false/);
  assert.match(runtime, /appendFederationEvent/);
  assert.match(operations, /verified: false/);
});

test("el contrato no afirma persistencia ni ejecución de cómputo inexistentes", () => {
  assert.match(operations, /executionStarted: false/);
  assert.match(operations, /indexUpdated: false/);
  assert.match(operations, /persisted: false/);
  assert.match(operations, /settlementCreated: false/);
});

test("la verificación del ledger es admin-only, de solo lectura y detecta manipulación", () => {
  const contract = registry.sharedContracts.routes.find((item) =>
    item.method === "GET" && item.path === "/api/v1/federation/domains/{code}/audit/verify");
  assert.ok(contract);
  assert.equal(contract.auth, "admin");
  assert.deepEqual(contract.appliesTo, ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
  assert.match(verifyRoute, /requireFederationAdmin/);
  assert.match(verifyRoute, /verifyFederationEventLedger/);
  assert.match(eventLedger, /PAYLOAD_DIGEST_MISMATCH/);
  assert.match(eventLedger, /EVENT_DIGEST_MISMATCH/);
  assert.match(eventLedger, /LEDGER_HEAD_MISMATCH/);
  assert.match(runtime, /MAX_SYNCHRONOUS_LEDGER_VERIFY_EVENTS = 50_000/);
  assert.match(runtime, /FEDERATION_LEDGER_TOO_LARGE/);
});
