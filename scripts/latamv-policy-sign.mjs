#!/usr/bin/env node
/**
 * Offline, multi-party LATAMV policy signing tool.
 * Private keys are read only by the local "sign" command; the assembler accepts
 * detached signature files and never requires private keys.
 */
import { createPrivateKey, createPublicKey, timingSafeEqual } from "node:crypto";
import { open, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import { signMsrValue, verifySignatureSet } from "../lib/msr/v2/crypto.ts";
import { HEPTAFEDERATED_POLICY_SCHEMA } from "../lib/governance/heptafederated-policy-adapter.ts";
import {
  LATAMV_POLICY_PURPOSE,
  LATAMV_SIGNED_POLICY_SCHEMA,
} from "../lib/governance/isabella-policy-gate.ts";

const FEDERATIONS = new Set([
  "cognition", "identity", "vault", "governance", "persistence", "territory", "education-culture",
]);

function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

async function readJson(path) {
  const raw = await readFile(path, "utf8");
  const value = JSON.parse(raw);
  if (!record(value)) throw new Error("JSON_ROOT_MUST_BE_OBJECT");
  return value;
}

function validatePolicyShape(policy) {
  if (!record(policy) || policy.schema !== HEPTAFEDERATED_POLICY_SCHEMA
    || !Number.isSafeInteger(policy.revision) || policy.revision < 1
    || !Array.isArray(policy.rules) || policy.rules.length < 1 || policy.rules.length > 2048) {
    throw new Error("POLICY_SCHEMA_INVALID");
  }
  return policy;
}

function validatePolicyWindow(policy, now = new Date()) {
  const issuedAt = Date.parse(policy.issuedAt);
  const expiresAt = Date.parse(policy.expiresAt);
  if (!Number.isFinite(issuedAt) || !Number.isFinite(expiresAt)
    || issuedAt > now.getTime() + 30_000
    || now.getTime() - issuedAt > 24 * 60 * 60 * 1_000
    || expiresAt <= now.getTime()
    || expiresAt - now.getTime() > 24 * 60 * 60 * 1_000
    || expiresAt - issuedAt > 24 * 60 * 60 * 1_000
    || expiresAt <= issuedAt) {
    throw new Error("POLICY_WINDOW_INVALID_OR_EXPIRED");
  }
  return policy;
}

function validateManifest(manifest) {
  if (!record(manifest) || !Array.isArray(manifest.keys) || manifest.keys.length < 2 || manifest.keys.length > 64) {
    throw new Error("KEY_MANIFEST_INVALID");
  }
  const ids = new Set();
  const publicKeys = new Set();
  for (const key of manifest.keys) {
    if (!record(key) || typeof key.key_id !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/u.test(key.key_id)
      || typeof key.public_key !== "string" || key.algorithm !== "Ed25519"
      || !FEDERATIONS.has(key.federation)
      || !["active", "revoked", "expired", "pending"].includes(key.status)) {
      throw new Error("KEY_MANIFEST_ENTRY_INVALID");
    }
    if (ids.has(key.key_id) || publicKeys.has(key.public_key)) throw new Error("KEY_MANIFEST_DUPLICATE");
    ids.add(key.key_id);
    publicKeys.add(key.public_key);
    const publicKey = createPublicKey(key.public_key);
    if (publicKey.asymmetricKeyType !== "ed25519") throw new Error("KEY_MANIFEST_SCHEME_INVALID");
  }
  return manifest;
}

function activeKey(manifest, keyId, now = new Date()) {
  const key = manifest.keys.find((entry) => entry.key_id === keyId);
  if (!key || key.status !== "active") throw new Error("SIGNER_KEY_NOT_ACTIVE");
  if (key.valid_from && Date.parse(key.valid_from) > now.getTime()) throw new Error("SIGNER_KEY_NOT_YET_VALID");
  if (key.valid_until && Date.parse(key.valid_until) <= now.getTime()) throw new Error("SIGNER_KEY_EXPIRED");
  if (key.revoked_at && Date.parse(key.revoked_at) <= now.getTime()) throw new Error("SIGNER_KEY_REVOKED");
  return key;
}

export function preparePolicy(template, ttlSeconds = 43_200, now = new Date()) {
  validatePolicyShape(template);
  if (!Number.isInteger(ttlSeconds) || ttlSeconds < 30 || ttlSeconds > 86_400) {
    throw new Error("TTL_MUST_BE_30_TO_86400_SECONDS");
  }
  return {
    schema: HEPTAFEDERATED_POLICY_SCHEMA,
    revision: template.revision,
    issuedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString(),
    rules: template.rules,
  };
}

export function createDetachedSignature(policyValue, manifestValue, keyId, privateKeyPem, now = new Date()) {
  const policy = validatePolicyWindow(validatePolicyShape(policyValue), now);
  const manifest = validateManifest(manifestValue);
  const key = activeKey(manifest, keyId, now);
  const privateKey = createPrivateKey(privateKeyPem);
  if (privateKey.asymmetricKeyType !== "ed25519") throw new Error("PRIVATE_KEY_MUST_BE_ED25519");
  const actualPublic = createPublicKey(privateKey).export({ type: "spki", format: "der" });
  const expectedPublic = createPublicKey(key.public_key).export({ type: "spki", format: "der" });
  if (actualPublic.length !== expectedPublic.length || !timingSafeEqual(actualPublic, expectedPublic)) {
    throw new Error("PRIVATE_KEY_DOES_NOT_MATCH_MANIFEST");
  }
  return {
    scheme: "Ed25519",
    key_id: keyId,
    context: LATAMV_POLICY_PURPOSE,
    signature: signMsrValue(LATAMV_POLICY_PURPOSE, policy.schema, policy, privateKeyPem),
  };
}

export function assembleSignedEnvelope(policyValue, manifestValue, signaturesValue, now = new Date()) {
  const policy = validatePolicyWindow(validatePolicyShape(policyValue), now);
  const manifest = validateManifest(manifestValue);
  if (!Array.isArray(signaturesValue) || signaturesValue.length < 2 || signaturesValue.length > 16) {
    throw new Error("AT_LEAST_TWO_SIGNATURES_REQUIRED");
  }
  const signerIds = signaturesValue.map((signature) => signature?.key_id);
  if (signerIds.some((id) => typeof id !== "string") || new Set(signerIds).size !== signerIds.length) {
    throw new Error("SIGNATURE_SIGNERS_MUST_BE_UNIQUE");
  }
  const verification = verifySignatureSet(signaturesValue, {
    purpose: LATAMV_POLICY_PURPOSE,
    schema: HEPTAFEDERATED_POLICY_SCHEMA,
    value: policy,
    keys: manifest,
    now,
    acceptance: "REQUIRE_QUORUM",
    quorum: 2,
  });
  if (!verification.ok || verification.satisfied < 2 || !verification.checks.every((check) => check.ok)) {
    throw new Error("SIGNATURE_QUORUM_INVALID");
  }
  const federationByKeyId = new Map(manifest.keys.map((key) => [key.key_id, key.federation]));
  const signingFederations = new Set(
    verification.checks.map((check) => federationByKeyId.get(check.key_id)).filter(Boolean),
  );
  if (signingFederations.size < 2) throw new Error("SIGNATURE_QUORUM_MUST_SPAN_TWO_FEDERATIONS");
  return { schema: LATAMV_SIGNED_POLICY_SCHEMA, policy, signatures: signaturesValue };
}

export function verifySignedEnvelope(envelopeValue, manifestValue, now = new Date()) {
  if (!record(envelopeValue) || envelopeValue.schema !== LATAMV_SIGNED_POLICY_SCHEMA) {
    throw new Error("SIGNED_ENVELOPE_SCHEMA_INVALID");
  }
  const assembled = assembleSignedEnvelope(envelopeValue.policy, manifestValue, envelopeValue.signatures, now);
  return {
    valid: true,
    revision: assembled.policy.revision,
    expiresAt: assembled.policy.expiresAt,
    signers: assembled.signatures.map((signature) => signature.key_id),
    federations: [...new Set(assembled.signatures.map((signature) =>
      manifestValue.keys.find((key) => key.key_id === signature.key_id)?.federation).filter(Boolean))],
  };
}

async function writeJsonExclusive(path, value) {
  await writeFile(path, JSON.stringify(value, null, 2) + "\n", { flag: "wx", mode: 0o600 });
}

function parseArgs(argv) {
  const result = { command: argv[0], signatures: [] };
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) throw new Error("UNKNOWN_ARGUMENT");
    const key = arg.slice(2);
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new Error("ARGUMENT_VALUE_REQUIRED");
    i += 1;
    if (key === "signature") result.signatures.push(value);
    else result[key.replaceAll("-", "_")] = value;
  }
  return result;
}

async function main(argv) {
  const args = parseArgs(argv);
  if (args.command === "prepare") {
    const template = await readJson(args.policy);
    const policy = preparePolicy(template, args.ttl_seconds === undefined ? 43_200 : Number(args.ttl_seconds));
    await writeJsonExclusive(args.out, policy);
    process.stdout.write(JSON.stringify({ prepared: true, revision: policy.revision, expiresAt: policy.expiresAt }) + "\n");
    return;
  }
  if (args.command === "sign") {
    const policy = await readJson(args.policy);
    const manifest = validateManifest(await readJson(args.manifest));
    const key = activeKey(manifest, args.key_id);
    const keyPath = args.private_key_file;
    if (!keyPath) throw new Error("PRIVATE_KEY_FILE_REQUIRED");
    const fh = await open(keyPath, "r");
    let privateKeyPem;
    try {
      const fileInfo = await fh.stat();
      if (process.platform !== "win32" && (fileInfo.mode & 0o077) !== 0) {
        throw new Error("PRIVATE_KEY_FILE_PERMISSIONS_MUST_BE_0600");
      }
      privateKeyPem = await fh.readFile({ encoding: "utf8" });
    } finally {
      await fh.close();
    }
    const signature = createDetachedSignature(policy, manifest, key.key_id, privateKeyPem);
    await writeJsonExclusive(args.out, signature);
    process.stdout.write(JSON.stringify({ signed: true, keyId: key.key_id, federation: key.federation }) + "\n");
    return;
  }
  if (args.command === "assemble") {
    const policy = await readJson(args.policy);
    const manifest = await readJson(args.manifest);
    const signatures = await Promise.all(args.signatures.map((path) => readJson(path)));
    const envelope = assembleSignedEnvelope(policy, manifest, signatures);
    await writeJsonExclusive(args.out, envelope);
    process.stdout.write(JSON.stringify({
      assembled: true,
      revision: envelope.policy.revision,
      signerCount: envelope.signatures.length,
      federations: [...new Set(envelope.signatures.map((signature) =>
        manifest.keys.find((key) => key.key_id === signature.key_id)?.federation).filter(Boolean))],
    }) + "\n");
    return;
  }
  if (args.command === "verify") {
    const envelope = await readJson(args.envelope);
    const manifest = await readJson(args.manifest);
    process.stdout.write(JSON.stringify(verifySignedEnvelope(envelope, manifest)) + "\n");
    return;
  }
  throw new Error("USAGE: prepare|sign|assemble|verify with --policy/--manifest/--out and signer-specific arguments");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`LATAMV_POLICY_TOOL_ERROR: ${error instanceof Error ? error.message : "UNKNOWN"}\n`);
    process.exitCode = 1;
  });
}
