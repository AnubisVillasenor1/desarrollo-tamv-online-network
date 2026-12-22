#!/usr/bin/env node
/**
 * Produce one node-local, subject-bound Ed25519 vote for Isabella MLOps promotion.
 * Run separately on each federation node; the node private key is never uploaded.
 */
import { createPrivateKey, sign } from "node:crypto";
import { pathToFileURL } from "node:url";
import { heptaVotePayload, HEPTA_CODES } from "../lib/isabella/mlops-crypto.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH = /^[a-f0-9]{64}$/;
const QUORUM_STATUSES = new Set(["CANARY", "PRODUCTION", "ROLLED_BACK"]);

export function buildHeptaVote(input, privateKeyPem, issuedAt = new Date().toISOString()) {
  if (!input || !UUID.test(input.modelId ?? "") || !UUID.test(input.manifestId ?? "") ||
      !HASH.test(input.weightsSha256 ?? "") || !QUORUM_STATUSES.has(input.targetStatus) ||
      !HEPTA_CODES.includes(input.federationCode) ||
      typeof input.nodeId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/.test(input.nodeId) ||
      !Number.isFinite(Date.parse(issuedAt))) {
    throw new Error("HEPTA_VOTE_INPUT_INVALID");
  }
  const subject = { modelId: input.modelId, weightsSha256: input.weightsSha256, manifestId: input.manifestId, targetStatus: input.targetStatus };
  const vote = { federationCode: input.federationCode, nodeId: input.nodeId, issuedAt };
  const signatureBase64 = sign(null, Buffer.from(heptaVotePayload(subject, vote), "utf8"), createPrivateKey(privateKeyPem)).toString("base64");
  return { ...vote, signatureBase64 };
}

function parseArgs(args) {
  const result = {};
  const allowed = new Set(["--model-id", "--weights-sha256", "--manifest-id", "--target-status"]);
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    if (!allowed.has(key)) throw new Error("HEPTA_VOTE_ARGUMENT_INVALID");
    const value = args[i + 1];
    if (!value || value.startsWith("--")) throw new Error("HEPTA_VOTE_ARGUMENT_VALUE_MISSING");
    result[key] = value;
    i += 1;
  }
  for (const key of allowed) if (!result[key]) throw new Error("HEPTA_VOTE_REQUIRED_ARGUMENT_MISSING");
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const privateKeyPem = process.env.ISABELLA_HEPTA_NODE_PRIVATE_KEY_PEM?.replace(/\\n/g, "\n").trim();
  const federationCode = process.env.ISABELLA_HEPTA_FEDERATION_CODE;
  const nodeId = process.env.ISABELLA_HEPTA_NODE_ID;
  if (!privateKeyPem || privateKeyPem.length < 80) throw new Error("HEPTA_NODE_PRIVATE_KEY_NOT_CONFIGURED");
  if (!HEPTA_CODES.includes(federationCode)) throw new Error("HEPTA_FEDERATION_CODE_NOT_CONFIGURED");
  const vote = buildHeptaVote({
    modelId: args["--model-id"],
    weightsSha256: args["--weights-sha256"],
    manifestId: args["--manifest-id"],
    targetStatus: args["--target-status"],
    federationCode,
    nodeId,
  }, privateKeyPem);
  process.stdout.write(JSON.stringify(vote) + "\n");
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (invokedPath === import.meta.url) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : "HEPTA_VOTE_GENERATION_FAILED";
    process.stderr.write(JSON.stringify({ component: "isabella-hepta-vote", errorCode: message.toUpperCase().replace(/[^A-Z0-9_:-]/g, "_").slice(0, 128) }) + "\n");
    process.exitCode = 1;
  });
}
