import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { executeFederationDomainOperation, DomainOperationError, isFederationCode } from "../lib/federation/domain-operations.ts";

const hash = (value) => createHash("sha256").update(value, "utf8").digest("hex");

test("F1 valida el sobre de credencial sin afirmar autenticidad criptográfica", () => {
  const result = executeFederationDomainOperation("F1", {
    operation: "credential.inspect", credentialId: "cred:001", subjectRef: "user:001",
    issuerRef: "issuer:tamv", claims: ["researcher", "member"],
  });
  assert.equal(result.decision, "metadata_validated");
  assert.equal(result.verified, false);
  assert.equal(result.claimsCount, 2);
  assert.match(result.claimsDigest, /^[a-f0-9]{64}$/u);
});

test("F2 deniega por defecto permisos de moderación y administración a miembros", () => {
  const denied = executeFederationDomainOperation("F2", {
    operation: "policy.evaluate", action: "manage.federation", resourceVisibility: "restricted",
  }, { actorRole: "member" });
  assert.equal(denied.decision, "deny");
  assert.equal(denied.failClosed, true);
  const allowed = executeFederationDomainOperation("F2", {
    operation: "policy.evaluate", action: "manage.federation", resourceVisibility: "restricted",
  }, { actorRole: "admin" });
  assert.equal(allowed.decision, "allow");
});

test("F3 valida límites de planificación sin iniciar ejecución", () => {
  const plan = executeFederationDomainOperation("F3", {
    operation: "compute.plan", cpu: 16, memoryMiB: 32768, timeoutSeconds: 600, network: "disabled",
  });
  assert.equal(plan.acceptedForPlanning, true);
  assert.equal(plan.requiresElevatedPool, true);
  assert.equal(plan.executionStarted, false);
});

test("F4 calcula SHA-256 y rechaza una huella declarada que no coincide", () => {
  const input = { operation: "knowledge.digest", documentId: "doc:alpha", sourceUri: "https://example.org/paper", mediaType: "text/plain", content: "TAMV evidence" };
  const valid = executeFederationDomainOperation("F4", { ...input, declaredSha256: hash(input.content) });
  assert.equal(valid.acceptedForIndexing, true);
  assert.equal(valid.contentSha256, hash(input.content));
  const invalid = executeFederationDomainOperation("F4", { ...input, declaredSha256: "0".repeat(64) });
  assert.equal(invalid.acceptedForIndexing, false);
  assert.equal(invalid.indexUpdated, false);
  assert.throws(() => executeFederationDomainOperation("F4", { ...input, sourceUri: "http://example.org/paper" }),
    (error) => error instanceof DomainOperationError && error.code === "DOMAIN_INPUT_INVALID");
});

test("F5 impide saltar la ruta gobernada de Isabella", () => {
  assert.throws(
    () => executeFederationDomainOperation("F5", { operation: "inference.enqueue" }),
    (error) => error instanceof DomainOperationError && error.code === "F5_GOVERNED_ROUTE_REQUIRED" && error.status === 409,
  );
});

test("F6 calcula cotización monetaria en unidades menores sin liquidar", () => {
  const quote = executeFederationDomainOperation("F6", {
    operation: "economy.quote", amountMinor: 101, currency: "MXN", feeBasisPoints: 250,
  });
  assert.equal(quote.feeMinor, 3);
  assert.equal(quote.totalMinor, 104);
  assert.equal(quote.quoteOnly, true);
  assert.equal(quote.settlementCreated, false);
});

test("F7 valida eventos de interacción y marca explícitamente la falta de persistencia", () => {
  const result = executeFederationDomainOperation("F7", {
    operation: "interaction.validate", eventId: "evt:001", eventType: "search",
    occurredAt: new Date().toISOString(), locale: "es-MX", payload: { queryLength: 8 },
  });
  assert.equal(result.accepted, true);
  assert.equal(result.persisted, false);
});

test("el contrato rechaza campos desconocidos, tamaños excesivos y códigos inválidos", () => {
  assert.equal(isFederationCode("F7"), true);
  assert.equal(isFederationCode("F8"), false);
  assert.throws(() => executeFederationDomainOperation("F2", {
    operation: "policy.evaluate", action: "manage.federation",
    resourceVisibility: "restricted", actorRole: "admin", bypass: true,
  }), (error) => error instanceof DomainOperationError && error.code === "DOMAIN_INPUT_INVALID");
  assert.throws(() => executeFederationDomainOperation("F4", {
    operation: "knowledge.digest", documentId: "doc:alpha", sourceUri: "https://example.org/paper",
    mediaType: "text/plain", content: "x".repeat(17000),
  }), (error) => error instanceof DomainOperationError && error.code === "DOMAIN_INPUT_TOO_LARGE");
});
