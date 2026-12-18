import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  MSR_CANONICALIZATION,
  POLICY_REGISTRY_SCHEMA,
  RECEIPT_VERSION,
  isReceiptShape,
  loadTrustedPolicyRegistry,
  parsePolicyRegistry,
  policyContentDigest,
  receiptStateForPolicyAction,
  resolvePolicyEvaluation,
  sealPolicy,
  sealReceipt,
  verifyReceipt,
} from "../lib/msr/v2/index.ts";

const NOW = new Date("2026-12-17T12:00:00.000Z");

function keypair() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  return {
    public: publicKey.export({ type: "spki", format: "pem" }).toString(),
    private: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
}

const policySigner = keypair();
const otherSigner = keypair();
const issuer = keypair();

const keys = {
  keys: [
    { key_id: "policy-1", algorithm: "Ed25519", public_key: policySigner.public, status: "active" },
    { key_id: "issuer-1", algorithm: "Ed25519", public_key: issuer.public, status: "active" },
  ],
};

function draft(overrides = {}) {
  return {
    policy_id: "MSR-POLICY-OPERATIONS",
    version: "2.0.0",
    status: "ACTIVE",
    effective_at: "2026-01-01T00:00:00.000Z",
    expires_at: null,
    decision_class: "D0",
    scope: { tenants: ["*"], operation_types: ["*"] },
    requires: {},
    default_action: "ALLOW",
    rules: [
      {
        rule_id: "R-MANUAL",
        priority: 1,
        condition: { field: "operation_type", op: "in", value: ["DELETE_RECORD", "EXPORT_IDENTITY"] },
        action: "REQUIRE_MANUAL_REVIEW",
        reason: "Operación sensible.",
      },
    ],
    canonicalization: MSR_CANONICALIZATION,
    ...overrides,
  };
}

function sealed(overrides = {}, signer = policySigner, keyId = "policy-1") {
  return sealPolicy(draft(overrides), { key_id: keyId, private_key: signer.private });
}

const allowPolicy = sealed();
const registryDocument = {
  schema: POLICY_REGISTRY_SCHEMA,
  keys,
  policies: [allowPolicy],
};

function loadDocument(document) {
  const dir = mkdtempSync(join(tmpdir(), "tamv-policy-registry-"));
  const file = join(dir, "registry.json");
  try {
    writeFileSync(file, typeof document === "string" ? document : JSON.stringify(document), "utf8");
    return loadTrustedPolicyRegistry({ MSR_V2_POLICY_REGISTRY_FILE: file });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function resolve(registry, policy, operation = { tenant_id: "default", operation_type: "REGISTER_RECORD" }) {
  return resolvePolicyEvaluation(
    registry,
    {
      policy_id: policy.policy_id,
      policy_version: policy.version,
      policy_digest: policy.content_digest,
    },
    operation,
    NOW,
  );
}

test("sin archivo configurado el registro no se activa y el modo anterior sigue fail-closed", () => {
  const loaded = loadTrustedPolicyRegistry({});
  assert.deepEqual(loaded, { configured: false, ok: true, registry: null });
});

test("un registro firmado válido se carga y resuelve por id, versión y digest", () => {
  const loaded = loadDocument(registryDocument);
  assert.equal(loaded.configured, true);
  assert.equal(loaded.ok, true);
  const result = resolve(loaded.registry, allowPolicy);
  assert.equal(result.ok, true);
  assert.equal(result.policy.policy_id, "MSR-POLICY-OPERATIONS");
  assert.equal(result.evaluation.action, "ALLOW");
  assert.equal(receiptStateForPolicyAction(result.evaluation.action), "AUTHORIZED");
});

test("una regla de política sensible exige revisión manual y no autoriza", () => {
  const loaded = loadDocument(registryDocument);
  const result = resolve(loaded.registry, allowPolicy, { tenant_id: "default", operation_type: "DELETE_RECORD" });
  assert.equal(result.ok, true);
  assert.equal(result.evaluation.action, "REQUIRE_MANUAL_REVIEW");
  assert.deepEqual(result.evaluation.matched_rules, ["R-MANUAL"]);
  assert.equal(receiptStateForPolicyAction(result.evaluation.action), "MANUAL_REVIEW");
});

test("política inexistente, versión distinta o digest discrepante se rechazan antes de evaluar", () => {
  const loaded = loadDocument(registryDocument);
  assert.equal(loaded.ok, true);
  const missing = resolvePolicyEvaluation(
    loaded.registry,
    { policy_id: "NO-EXISTE", policy_version: "1.0.0", policy_digest: allowPolicy.content_digest },
    { tenant_id: "default", operation_type: "X" },
    NOW,
  );
  assert.equal(missing.ok, false);
  assert.equal(missing.code, "POLICY_NOT_FOUND");

  const wrongVersion = resolvePolicyEvaluation(
    loaded.registry,
    { policy_id: allowPolicy.policy_id, policy_version: "9.9.9", policy_digest: allowPolicy.content_digest },
    { tenant_id: "default", operation_type: "X" },
    NOW,
  );
  assert.equal(wrongVersion.ok, false);
  assert.equal(wrongVersion.code, "POLICY_NOT_FOUND");

  const wrongDigest = resolvePolicyEvaluation(
    loaded.registry,
    {
      policy_id: allowPolicy.policy_id,
      policy_version: allowPolicy.version,
      policy_digest: `sha256:${"0".repeat(64)}`,
    },
    { tenant_id: "default", operation_type: "X" },
    NOW,
  );
  assert.equal(wrongDigest.ok, false);
  assert.equal(wrongDigest.code, "POLICY_DIGEST_MISMATCH");
});

test("un digest manipulado, firma inválida o política con clave revocada se deniegan", () => {
  const tampered = { ...allowPolicy, default_action: "DENY" };
  const parsedTampered = parsePolicyRegistry({ ...registryDocument, policies: [tampered] });
  assert.equal(parsedTampered.ok, false);
  assert.equal(parsedTampered.code, "POLICY_REGISTRY_DIGEST_MISMATCH");

  const badSignature = {
    ...allowPolicy,
    signature_set: [{ ...allowPolicy.signature_set[0], signature: "A".repeat(64) }],
  };
  const loadedBadSignature = loadDocument({ ...registryDocument, policies: [badSignature] });
  assert.equal(loadedBadSignature.ok, true);
  const badResult = resolve(loadedBadSignature.registry, badSignature);
  assert.equal(badResult.ok, true);
  assert.equal(badResult.evaluation.action, "DENY");
  assert.ok(badResult.evaluation.failures.includes("POLICY_SIGNATURE_INVALID"));

  const wrongKeyPolicy = sealed({}, otherSigner, "policy-1");
  const loadedWrongKey = loadDocument({ ...registryDocument, policies: [wrongKeyPolicy] });
  assert.equal(loadedWrongKey.ok, true);
  const wrongKeyResult = resolve(loadedWrongKey.registry, wrongKeyPolicy);
  assert.equal(wrongKeyResult.evaluation.action, "DENY");

  const revokedKeys = {
    keys: keys.keys.map((key) => (key.key_id === "policy-1" ? { ...key, status: "revoked" } : key)),
  };
  const loadedRevoked = loadDocument({ ...registryDocument, keys: revokedKeys });
  assert.equal(loadedRevoked.ok, true);
  const revokedResult = resolve(loadedRevoked.registry, allowPolicy);
  assert.equal(revokedResult.evaluation.action, "DENY");
  assert.ok(revokedResult.evaluation.failures.includes("POLICY_SIGNATURE_INVALID"));
  assert.ok(revokedResult.evaluation.reasons.some((item) => item.includes("KEY_REVOKED")));
});

test("estados no activos, caducidad o ausencia de firma se rechazan en la evaluación", () => {
  const unsigned = { ...allowPolicy, signature_set: [] };
  const loadedUnsigned = loadDocument({ ...registryDocument, policies: [unsigned] });
  assert.equal(loadedUnsigned.ok, true);
  const unsignedResult = resolve(loadedUnsigned.registry, unsigned);
  assert.equal(unsignedResult.evaluation.action, "DENY");
  assert.ok(unsignedResult.evaluation.failures.includes("POLICY_UNSIGNED"));

  const expired = sealed({ expires_at: "2026-06-01T00:00:00.000Z" });
  const loadedExpired = loadDocument({ ...registryDocument, policies: [expired] });
  assert.equal(loadedExpired.ok, true);
  const expiredResult = resolve(loadedExpired.registry, expired);
  assert.equal(expiredResult.evaluation.action, "DENY");
  assert.ok(expiredResult.evaluation.failures.includes("POLICY_EXPIRED"));

  const revoked = sealed({ status: "REVOKED" });
  const loadedRevoked = loadDocument({ ...registryDocument, policies: [revoked] });
  assert.equal(loadedRevoked.ok, true);
  const revokedResult = resolve(loadedRevoked.registry, revoked);
  assert.equal(revokedResult.evaluation.action, "DENY");
  assert.ok(revokedResult.evaluation.failures.includes("POLICY_REVOKED"));
});

test("registros inválidos se rechazan completos: JSON roto, duplicados, esquema o claves inválidas", () => {
  const malformed = loadDocument("{no-es-json");
  assert.equal(malformed.configured, true);
  assert.equal(malformed.ok, false);
  assert.equal(malformed.code, "POLICY_REGISTRY_INVALID_JSON");

  const badSchema = loadDocument({ ...registryDocument, schema: "OTRO" });
  assert.equal(badSchema.ok, false);
  assert.equal(badSchema.code, "POLICY_REGISTRY_SCHEMA_INVALID");

  const duplicate = loadDocument({ ...registryDocument, policies: [allowPolicy, allowPolicy] });
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.code, "POLICY_REGISTRY_VERSION_CONFLICT");

  const duplicatedKey = loadDocument({
    ...registryDocument,
    keys: { keys: [keys.keys[0], keys.keys[0]] },
  });
  assert.equal(duplicatedKey.ok, false);
  assert.equal(duplicatedKey.code, "POLICY_REGISTRY_KEYS_INVALID");

  const noPolicies = loadDocument({ ...registryDocument, policies: [] });
  assert.equal(noPolicies.ok, false);
  assert.equal(noPolicies.code, "POLICY_REGISTRY_POLICIES_INVALID");

  const missingFile = loadTrustedPolicyRegistry({ MSR_V2_POLICY_REGISTRY_FILE: "no-existe-este-archivo.json" });
  assert.equal(missingFile.configured, true);
  assert.equal(missingFile.ok, false);
  assert.equal(missingFile.code, "POLICY_REGISTRY_UNREADABLE");
});

test("el recibo autorizado incluye la evaluación firmada y el verificador rechaza estados incoherentes", () => {
  const loaded = loadDocument(registryDocument);
  assert.equal(loaded.ok, true);
  const resolution = resolve(loaded.registry, allowPolicy);
  assert.equal(resolution.ok, true);
  assert.equal(policyContentDigest(allowPolicy), allowPolicy.content_digest);

  const evaluation = resolution.evaluation;
  const baseDraft = {
    receipt_version: RECEIPT_VERSION,
    receipt_id: "receipt-policy-1",
    operation_id: "op-policy-1",
    tenant_reference: "default",
    principal_reference: "principal-1",
    operation_type: "REGISTER_RECORD",
    request_digest: `sha256:${"a".repeat(64)}`,
    canonicalization: MSR_CANONICALIZATION,
    domain_separator: "TAMV-MSR-V2",
    policy: {
      policy_id: allowPolicy.policy_id,
      policy_version: allowPolicy.version,
      policy_digest: allowPolicy.content_digest,
    },
    policy_evaluation: {
      action: evaluation.action,
      decision_class: evaluation.decision_class,
      policy_digest: evaluation.policy_digest,
      operation_digest: evaluation.operation_digest,
      evaluated_at: evaluation.evaluated_at,
      matched_rules: evaluation.matched_rules,
      failures: evaluation.failures,
      requires_human_approval: evaluation.requires_human_approval,
    },
    state: "AUTHORIZED",
    finality_level: "LOCAL_DURABLE",
    chain_id: `sha256:${"b".repeat(64)}`,
    issued_at: NOW.toISOString(),
    expires_at: null,
    verification: { public_verification: false },
  };
  const receipt = sealReceipt(baseDraft, { key_id: "issuer-1", private_key: issuer.private });
  assert.equal(isReceiptShape(receipt), true);
  const report = verifyReceipt(receipt, { keys, now: NOW });
  assert.ok(report.result === "VALID" || report.result === "VALID_WITH_WARNINGS", JSON.stringify(report.failures));

  const forgedState = { ...receipt, state: "FINALIZED" };
  assert.equal(isReceiptShape(forgedState), true);
  const unauthorized = { ...receipt, state: "AUTHORIZED", policy_evaluation: { ...receipt.policy_evaluation, action: "DENY" } };
  assert.equal(isReceiptShape(unauthorized), false);
  const missingEvaluation = { ...receipt, policy_evaluation: undefined };
  assert.equal(isReceiptShape(missingEvaluation), false);
});
