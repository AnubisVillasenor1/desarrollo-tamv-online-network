import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  FEDERATION_DOMAIN_METADATA,
  evaluateFederationDomain,
  identitySovereignty,
  governancePolicy,
  computeInfrastructure,
  knowledgeMemoryLookup,
  knowledgeMemory,
  cognitiveSystems,
  networkEconomy,
  applicationsInteraction,
  timingSafeTokenEqual,
} from "../lib/federation/domains.ts";
import {
  FEDERATION_EVENT_SCHEMA,
  FEDERATION_EVENT_SCHEMA_VERSION,
  createFederationEvent,
  verifyFederationEvent,
  replayFederationEvents,
  adaptLegacyFederationEvent,
  FederationEventError,
} from "../lib/federation/events.ts";
import { parseFederationRegistry, parseTaxonomyAdapters } from "../lib/federation/canonical-registry.ts";

const registry = parseFederationRegistry(JSON.parse(readFileSync("config/federations/registry.v2.json", "utf8")));
const catalog = parseTaxonomyAdapters(JSON.parse(readFileSync("config/federations/taxonomy-adapters.v1.json", "utf8")));
const NOW = "2026-12-23T12:00:00.000Z";
const context = { now: NOW, registry };

function eventInput(overrides = {}) {
  return {
    issuer: "F4",
    type: "knowledge.lookup",
    subject: "corpus/local",
    idempotencyKey: "evt-k-000001",
    sequence: 1,
    timestamp: NOW,
    provenance: {
      sourcePath: "data/isabella/corpus.json",
      sourceSha256: `sha256:${"a".repeat(64)}`,
      policyVersion: "v2.0.0",
    },
    payload: { query: "federacion" },
    ...overrides,
  };
}

test("all seven canonical federations expose a local domain module with honest verification flags", () => {
  assert.deepEqual(FEDERATION_DOMAIN_METADATA.map((item) => item.code), ["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);
  for (const item of FEDERATION_DOMAIN_METADATA) {
    assert.equal(item.implemented, true);
    assert.equal(item.grantsAuthority, false);
    assert.equal(item.operationalVerification, "UNVERIFIED");
    assert.match(item.id, /^fed\./u);
  }
  assert.equal(registry.federations.length, 7);
});

test("F1 verifies Ed25519 identity attestations and rejects PII and tampered signatures", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const message = "tamv-node-identity-attestation";
  const signatureBase64 = sign(null, Buffer.from(message, "utf8"), privateKey).toString("base64");
  const input = {
    identityId: "node-f1-01",
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }).toString(),
    message,
    signatureBase64,
    personalDataFields: ["organization"],
  };
  const ok = identitySovereignty(input, context);
  assert.equal(ok.status, "evaluated");
  assert.equal(ok.result.signatureValid, true);
  assert.equal(ok.result.personalDataSegregated, true);
  assert.equal(ok.result.oidcFederationVerified, false);
  assert.equal(ok.grantsAuthority, false);

  const pii = identitySovereignty({ ...input, personalDataFields: ["email"] }, context);
  assert.equal(pii.status, "denied");
  assert.equal(pii.reasonCode, "F1_PERSONAL_DATA_BOUNDARY_VIOLATION");

  const tampered = identitySovereignty({ ...input, message: "otro-mensaje" }, context);
  assert.equal(tampered.status, "denied");
  assert.equal(tampered.reasonCode, "F1_SIGNATURE_INVALID");
});

test("F2 evaluates versioned rules with deny precedence, expiry and default deny", () => {
  const rules = [
    { id: "allow-status", effect: "allow", roles: ["operator"], actions: ["read.status"], resources: ["federation/*"] },
    { id: "deny-secret", effect: "deny", roles: ["operator"], actions: ["read.status"], resources: ["federation/secrets"] },
    { id: "expired", effect: "allow", roles: ["operator"], actions: ["compute.lease"], resources: ["federation/*"], expiresAt: "2020-01-01T00:00:00.000Z" },
  ];
  const base = { policyVersion: "policy-v1", actor: { id: "user-1", roles: ["operator"] }, rules };
  const allowed = governancePolicy({ ...base, action: "read.status", resource: "federation/nodes" }, context);
  assert.equal(allowed.status, "evaluated");
  assert.equal(allowed.result.allow, true);
  assert.equal(allowed.result.matchedRuleId, "allow-status");
  assert.match(allowed.result.policyDigest, /^sha256:[a-f0-9]{64}$/u);

  const denied = governancePolicy({ ...base, action: "read.status", resource: "federation/secrets" }, context);
  assert.equal(denied.result.allow, false);
  assert.equal(denied.result.effect, "deny");

  const defaultDeny = governancePolicy({ ...base, action: "compute.lease", resource: "federation/nodes" }, context);
  assert.equal(defaultDeny.result.allow, false);
  assert.equal(defaultDeny.result.effect, "default_deny");
});

test("F3 enforces registry allowedTasks, bounded quotas and isolation tags", () => {
  const ok = computeInfrastructure({
    federationCode: "F4", taskType: "knowledge.lookup", nodeId: "f4-node-01",
    activeLeases: 2, maxLeasesPerNode: 5, isolationTag: "tenant-a",
  }, context);
  assert.equal(ok.status, "evaluated");
  assert.equal(ok.result.remainingLeases, 3);

  const disallowed = computeInfrastructure({
    federationCode: "F1", taskType: "knowledge.lookup", nodeId: "f1-node-01",
    activeLeases: 0, maxLeasesPerNode: 5, isolationTag: "tenant-a",
  }, context);
  assert.equal(disallowed.status, "denied");
  assert.equal(disallowed.reasonCode, "F3_TASK_NOT_ALLOWED");

  const exhausted = computeInfrastructure({
    federationCode: "F4", taskType: "knowledge.lookup", nodeId: "f4-node-01",
    activeLeases: 5, maxLeasesPerNode: 5, isolationTag: "tenant-a",
  }, context);
  assert.equal(exhausted.reasonCode, "F3_QUOTA_EXHAUSTED");
});

test("F4 knowledge.lookup executes against the local versioned corpus with provenance and bounds", () => {
  const result = knowledgeMemoryLookup({ query: "federacion", limit: 5 });
  assert.equal(result.schema, "tamv.federation.knowledge.lookup/v1");
  assert.equal(result.provenance, "local-versioned-corpus");
  assert.equal(result.grantsAuthority, false);
  assert.match(result.corpusDigest, /^sha256:[a-f0-9]{64}$/u);
  assert.ok(result.documentCount > 1000);
  assert.ok(result.matches.length >= 1 && result.matches.length <= 5);
  for (const match of result.matches) {
    assert.match(match.path, /^[^/]/u);
    assert.ok(match.score > 0);
    assert.ok(match.excerpt.length <= 320);
  }
  assert.throws(() => knowledgeMemoryLookup({ query: "a" }), /2 y 200/u);
  assert.throws(() => knowledgeMemoryLookup({ query: "federacion", limit: 99 }), /1 y 10/u);
  assert.throws(() => knowledgeMemoryLookup({ query: "federacion", pathPrefix: "../" }), /ruta no es válido/u);

  const deniedByDomain = knowledgeMemory({ query: "x" }, context);
  assert.equal(deniedByDomain.status, "denied");
  assert.equal(deniedByDomain.reasonCode, "F4_QUERY_INVALID");
});

test("F5 preflight requires consent and human approval and fails closed without gateway token", () => {
  const noConsent = cognitiveSystems({ message: "hola", consentGranted: false, humanApproved: true }, { ...context, env: {} });
  assert.equal(noConsent.status, "denied");
  assert.equal(noConsent.reasonCode, "F5_CONSENT_OR_APPROVAL_REQUIRED");

  const unconfigured = cognitiveSystems({ message: "hola", consentGranted: true, humanApproved: true }, { ...context, env: {} });
  assert.equal(unconfigured.status, "unavailable");
  assert.equal(unconfigured.reasonCode, "F5_GATEWAY_NOT_CONFIGURED");

  const ok = cognitiveSystems(
    { message: "hola", consentGranted: true, humanApproved: true },
    { ...context, env: { TAMV_ISABELLA_EXECUTOR_TOKEN: "x".repeat(40) } },
  );
  assert.equal(ok.status, "evaluated");
  assert.equal(ok.result.inferenceVerified, false);
  assert.equal(ok.result.preflightAccepted, true);
});

test("F6 emits canonical outbox receipts without claiming settlement", () => {
  const ok = networkEconomy({ event: eventInput() }, context);
  assert.equal(ok.status, "evaluated");
  assert.equal(ok.result.settlementVerified, false);
  assert.equal(ok.result.receipt.schema, FEDERATION_EVENT_SCHEMA);
  const denied = networkEconomy({ event: { ...eventInput(), issuer: "FX" } }, context);
  assert.equal(denied.status, "denied");
  assert.equal(denied.reasonCode, "EVENT_UNKNOWN_MAPPING");
});

test("F7 normalizes interaction surfaces with consent and default-deny scopes", () => {
  const ok = applicationsInteraction({
    surface: "voice", channelId: "chan-01", consentGranted: true,
    scopes: ["knowledge.lookup", "interaction.reply"], message: "consulta\u0007  federada",
  }, context);
  assert.equal(ok.status, "evaluated");
  assert.equal(ok.result.redacted, true);
  assert.equal(ok.result.normalizedMessage, "consulta federada");

  const unknown = applicationsInteraction({
    surface: "web", channelId: "chan-01", consentGranted: true,
    scopes: ["admin.override"], message: "hola",
  }, context);
  assert.equal(unknown.reasonCode, "F7_UNKNOWN_SCOPE");
});

test("evaluateFederationDomain dispatches all seven codes and rejects unknown codes", () => {
  assert.equal(evaluateFederationDomain("F2", {
    policyVersion: "v1", actor: { id: "u", roles: ["admin"] }, action: "read.status",
    resource: "federation/status", rules: [{ id: "r1", effect: "allow", roles: ["admin"], actions: ["read.status"], resources: ["federation/status"] }],
  }, context).status, "evaluated");
  assert.throws(() => evaluateFederationDomain("F9", {}, context), /desconocido/u);
  assert.equal(timingSafeTokenEqual("a".repeat(32), "a".repeat(32)), true);
  assert.equal(timingSafeTokenEqual("a".repeat(32), "b".repeat(32)), false);
});

test("FED-INTEROP-001 events carry version, issuer, idempotency, timestamp, provenance and canonical digest", () => {
  const event = createFederationEvent(eventInput());
  assert.equal(event.schema, FEDERATION_EVENT_SCHEMA);
  assert.equal(event.schemaVersion, FEDERATION_EVENT_SCHEMA_VERSION);
  assert.match(event.eventId, /^sha256:[a-f0-9]{64}$/u);
  assert.equal(verifyFederationEvent(event, { now: Date.parse(NOW) }).eventId, event.eventId);
  assert.throws(
    () => createFederationEvent(eventInput({ issuer: "F0" })),
    (error) => error instanceof FederationEventError && error.code === "EVENT_UNKNOWN_MAPPING",
  );
  assert.throws(
    () => createFederationEvent(eventInput({ provenance: { sourcePath: "a", sourceSha256: "no-digest", policyVersion: "v1" } })),
    (error) => error instanceof FederationEventError && error.code === "EVENT_PROVENANCE_INVALID",
  );
});

test("event verification rejects payload tampering, forged eventId, unknown schema and stale timestamps", () => {
  const event = createFederationEvent(eventInput());
  assert.throws(
    () => verifyFederationEvent({ ...event, payload: { query: "otro" } }, { now: Date.parse(NOW) }),
    (error) => error instanceof FederationEventError && error.code === "EVENT_INTEGRITY_INVALID",
  );
  assert.throws(
    () => verifyFederationEvent({ ...event, eventId: `sha256:${"0".repeat(64)}` }, { now: Date.parse(NOW) }),
    (error) => error instanceof FederationEventError && error.code === "EVENT_INTEGRITY_INVALID",
  );
  assert.throws(
    () => verifyFederationEvent({ ...event, schemaVersion: 2 }, { now: Date.parse(NOW) }),
    (error) => error instanceof FederationEventError && error.code === "EVENT_UNSUPPORTED_SCHEMA",
  );
  assert.throws(
    () => verifyFederationEvent(event, { now: Date.parse(NOW) + 600_000 }),
    (error) => error instanceof FederationEventError && error.code === "EVENT_TIMESTAMP_OUT_OF_WINDOW",
  );
});

test("replay deduplicates idempotent events and rejects conflicts, out-of-order sequences and injected corruption", () => {
  const first = createFederationEvent(eventInput());
  const second = createFederationEvent(eventInput({ sequence: 2, idempotencyKey: "evt-k-000002" }));
  const conflict = createFederationEvent(eventInput({ sequence: 3, idempotencyKey: "evt-k-000001", payload: { query: "distinto" } }));
  const outOfOrder = createFederationEvent(eventInput({ sequence: 1, idempotencyKey: "evt-k-000003" }));
  const corrupted = { ...createFederationEvent(eventInput({ sequence: 3, idempotencyKey: "evt-k-000004" })), payload: { query: "inyectado" } };

  const report = replayFederationEvents([first, first, second, conflict, outOfOrder, corrupted], { now: Date.parse(NOW) });
  assert.equal(report.applied.length, 2);
  assert.equal(report.duplicates.length, 1);
  assert.deepEqual(report.rejected.map((item) => item.code), [
    "EVENT_IDEMPOTENCY_CONFLICT",
    "EVENT_SEQUENCE_OUT_OF_ORDER",
    "EVENT_INTEGRITY_INVALID",
  ]);
  assert.equal(report.lastSequenceByIssuer.F4, 2);
});

test("legacy taxonomy adaptation rejects unmapped items by default and accepts only recorded MAPPED decisions", () => {
  assert.equal(catalog.decisions.length, 0);
  const baseEvent = eventInput();
  assert.throws(
    () => adaptLegacyFederationEvent(catalog, { taxonomyId: "isabella-yun-registry", legacyId: "1", event: baseEvent }),
    (error) => error instanceof FederationEventError && error.code === "EVENT_UNKNOWN_MAPPING",
  );
  const mappedCatalog = {
    ...catalog,
    decisions: [{
      id: "dec-test-1", taxonomyId: "isabella-yun-registry", legacyId: "1",
      outcome: "MAPPED", canonicalCode: "F1", author: "test", date: NOW,
      justification: "Decisión de prueba en memoria", source: "test",
    }],
  };
  const adapted = adaptLegacyFederationEvent(mappedCatalog, { taxonomyId: "isabella-yun-registry", legacyId: "1", event: baseEvent });
  assert.equal(adapted.issuer, "F1");
});
