import assert from "node:assert/strict";
import test from "node:test";
import { createAccountPolicyProof, verifyAccountPolicyProof } from "../lib/account-policy-proof.ts";

const env = { BETTER_AUTH_SECRET: "a".repeat(48) };
const acceptedAt = 1_800_000_000_000;

test("policy proof is bound to the verified account email and current policy", () => {
  const proof = createAccountPolicyProof(" Person@Example.com ", env, acceptedAt);
  assert.equal(verifyAccountPolicyProof(proof, "person@example.com", env, acceptedAt + 1_000), true);
  assert.equal(verifyAccountPolicyProof(proof, "other@example.com", env, acceptedAt + 1_000), false);
});

test("policy proof rejects tampering, expiry, and invalid signing configuration", () => {
  const proof = createAccountPolicyProof("person@example.com", env, acceptedAt);
  const [payload, signature] = proof.split(".");
  const base64url = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
  const finalCharacter = base64url[base64url.indexOf(signature.at(-1)) | 1]
  const changedSignature = `${payload}.${signature.slice(0, -1)}${finalCharacter}`;
  assert.equal(verifyAccountPolicyProof(changedSignature, "person@example.com", env, acceptedAt + 1_000), false);
  assert.equal(verifyAccountPolicyProof(proof, "person@example.com", env, acceptedAt + 30 * 60 * 1000), false);
  assert.equal(verifyAccountPolicyProof(proof, "person@example.com", {}, acceptedAt + 1_000), false);
  assert.throws(() => createAccountPolicyProof("person@example.com", {}, acceptedAt), /not configured/);
});
