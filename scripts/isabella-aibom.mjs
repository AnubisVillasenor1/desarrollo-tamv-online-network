#!/usr/bin/env node
/**
 * Generate a signed AIBOM registration payload for an already human-approved
 * native Isabella model. By default prints JSON to stdout; --submit sends it
 * to the governed registry. It never activates a model.
 */
import { createPrivateKey, createPublicKey, createHash, sign } from "node:crypto";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { aibomSigningPayload } from "../lib/isabella/mlops-crypto.ts";

const { Pool } = pg;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH = /^[a-f0-9]{64}$/;
const SAFE_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;

export function buildAibomRegistrationPayload(input, privateKeyPem, signerPublicKeyHex, createdAt = new Date().toISOString()) {
  if (!input || !UUID.test(input.modelId ?? "") || typeof input.nativeModelId !== "string" ||
      input.nativeModelId.length < 3 || input.nativeModelId.length > 180 ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(input.nativeModelId) ||
      !SAFE_NAME.test(input.modelName ?? "") || !/^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/.test(input.version ?? "") ||
      !HASH.test(input.weightsSha256 ?? "") || !HASH.test(input.datasetSha256 ?? "")) {
    throw new Error("AIBOM_INPUT_INVALID");
  }
  if (!/^[a-f0-9]{64}$/.test(signerPublicKeyHex ?? "")) throw new Error("AIBOM_SIGNER_PUBLIC_KEY_INVALID");
  const privateKey = createPrivateKey(privateKeyPem);
  const publicDer = createPublicKey(privateKey).export({ format: "der", type: "spki" });
  const derivedPublicKeyHex = publicDer.subarray(publicDer.length - 32).toString("hex");
  if (derivedPublicKeyHex !== signerPublicKeyHex) throw new Error("AIBOM_SIGNING_KEY_PAIR_MISMATCH");

  const weightsUri = "tamv-db://isabella_ml_models/" + input.nativeModelId;
  const spdxId = "SPDXRef-TAMV-Isabella-" + input.modelName + "-" + input.version;
  const manifestJson = {
    "@context": "https://spdx.org/rdf/3.0.1/spdx-context.jsonld",
    "@graph": [
      {
        "@id": spdxId,
        "@type": "SpdxDocument",
        name: "TAMV Isabella AI Model Bill of Materials",
        spdxVersion: "SPDX-3.0",
        creationInfo: {
          created: createdAt,
          createdBy: ["Organization: TAMV Online Network"],
          licenseListVersion: "3.26",
          comment: "Sovereign ML artifact provenance; deployment requires independent governance approval.",
        },
      },
      {
        "@id": "SPDXRef-Model-" + input.weightsSha256.slice(0, 16),
        "@type": "AiModel",
        name: input.modelName,
        version: input.version,
        algorithm: input.algorithm ?? "standardized-logistic-regression",
        checksums: [{ algorithm: "sha256", checksumValue: input.weightsSha256 }],
      },
      {
        "@id": "SPDXRef-Dataset-" + input.datasetSha256.slice(0, 16),
        "@type": "Dataset",
        name: input.datasetId ?? "unlabeled-dataset",
        checksums: [{ algorithm: "sha256", checksumValue: input.datasetSha256 }],
      },
    ],
  };
  const signingInput = {
    modelId: input.modelId,
    spdxId,
    schemaVersion: "3.0.0-AI",
    weightsSha256: input.weightsSha256,
    weightsUri,
    manifestJson,
  };
  const payload = aibomSigningPayload(signingInput);
  const signedPayloadHash = createHash("sha256").update(payload, "utf8").digest("hex");
  const ed25519Signature = sign(null, Buffer.from(payload, "utf8"), privateKey).toString("base64");
  return {
    modelId: input.modelId,
    nativeModelId: input.nativeModelId,
    modelName: input.modelName,
    version: input.version,
    framework: input.framework ?? "OpenFL-Native",
    federationNodeOrigin: input.federationNodeOrigin ?? "F5_ISABELLA",
    manifest: { spdxId, schemaVersion: "3.0.0-AI", manifestJson, signedPayloadHash, ed25519Signature, signerPublicKeyHex },
  };
}

function parseArgs(args) {
  const result = { submit: false };
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    if (key === "--submit") { result.submit = true; continue; }
    if (!["--native-model-id", "--registry-model-id", "--model-name", "--version"].includes(key)) throw new Error("AIBOM_ARGUMENT_INVALID");
    const value = args[i + 1];
    if (!value || value.startsWith("--")) throw new Error("AIBOM_ARGUMENT_VALUE_MISSING");
    result[key] = value;
    i += 1;
  }
  for (const key of ["--native-model-id", "--registry-model-id", "--model-name", "--version"]) {
    if (!result[key]) throw new Error("AIBOM_REQUIRED_ARGUMENT_MISSING");
  }
  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const databaseUrl = process.env.DATABASE_URL;
  const privateKeyPem = process.env.ISABELLA_ML_AIBOM_SIGNING_PRIVATE_KEY_PEM?.replace(/\\n/g, "\n").trim();
  const publicKeyHex = process.env.ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX?.trim() ?? "";
  if (!databaseUrl) throw new Error("DATABASE_URL_NOT_CONFIGURED");
  if (!privateKeyPem || privateKeyPem.length < 80) throw new Error("AIBOM_SIGNING_PRIVATE_KEY_NOT_CONFIGURED");
  const pool = new Pool({ connectionString: databaseUrl, max: 1, connectionTimeoutMillis: 10_000, application_name: "isabella-aibom-generator" });
  try {
    const found = await pool.query(
      "SELECT model_id,model_hash,dataset_hash,dataset_id,algorithm,status FROM public.isabella_ml_models WHERE model_id=$1",
      [args["--native-model-id"]],
    );
    if (found.rowCount !== 1) throw new Error("NATIVE_ML_ARTIFACT_NOT_FOUND");
    const model = found.rows[0];
    if (model.status !== "APPROVED") throw new Error("NATIVE_ML_ARTIFACT_REQUIRES_HUMAN_APPROVAL");
    const weightsSha256 = String(model.model_hash).trim();
    const datasetSha256 = String(model.dataset_hash).trim();
    if (!HASH.test(weightsSha256) || !HASH.test(datasetSha256)) throw new Error("NATIVE_ML_ARTIFACT_DIGEST_INVALID");
    const payload = buildAibomRegistrationPayload({
      modelId: args["--registry-model-id"],
      nativeModelId: args["--native-model-id"],
      modelName: args["--model-name"],
      version: args["--version"],
      weightsSha256,
      datasetSha256,
      datasetId: String(model.dataset_id),
      algorithm: String(model.algorithm),
    }, privateKeyPem, publicKeyHex);
    if (!args.submit) {
      process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
      return;
    }
    const baseUrl = process.env.ISABELLA_ML_API_BASE_URL;
    const token = process.env.ISABELLA_ML_TRAIN_TOKEN;
    if (!baseUrl || !token || token.length < 32) throw new Error("AIBOM_SUBMISSION_CONFIG_NOT_CONFIGURED");
    const url = new URL("/api/v1/isabella/ml/registry", baseUrl);
    if (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) {
      throw new Error("AIBOM_SUBMISSION_REQUIRES_HTTPS");
    }
    if (url.username || url.password || url.search || url.hash) throw new Error("AIBOM_SUBMISSION_URL_INVALID");
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(payload),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    let body;
    try { body = text ? JSON.parse(text) : {}; } catch { throw new Error("AIBOM_REGISTRY_INVALID_RESPONSE"); }
    if (!response.ok) {
      const code = body && typeof body.error === "string" && /^[A-Z0-9_:-]{3,128}$/.test(body.error) ? body.error : "HTTP_" + response.status;
      throw new Error("AIBOM_REGISTRY_" + response.status + "_" + code);
    }
    process.stdout.write(JSON.stringify({ submitted: true, modelId: body.modelId, nativeModelId: body.nativeModelId, status: body.status, aibomManifestId: body.aibomManifestId, receiptHash: body.receiptHash }) + "\n");
  } finally {
    await pool.end();
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (invokedPath === import.meta.url) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : "AIBOM_GENERATION_FAILED";
    process.stderr.write(JSON.stringify({ component: "isabella-aibom-generator", errorCode: message.toUpperCase().replace(/[^A-Z0-9_:-]/g, "_").slice(0, 128) }) + "\n");
    process.exitCode = 1;
  });
}
