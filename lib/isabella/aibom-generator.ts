import { createPrivateKey, createPublicKey, sign as cryptoSign } from "node:crypto";

import { aibomSigningPayload, canonicalJson, sha256Hex, verifyAibomSignature } from "./mlops-crypto.ts";

/**
 * AIBOMGenerator — SPDX 3.0 AI manifest builder for Isabella Sovereign ML.
 *
 * Produces a JSON-LD manifest whose `@graph` contains the model and dataset
 * elements, signs the canonical signing payload with Ed25519 and returns the
 * exact fields the governed registry route verifies. It never activates a
 * model and never talks to the database.
 */

export interface SPDX3AIBOMManifest {
  "@context": string;
  "@graph": Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface AIBOMGenerationInput {
  modelId: string;
  modelName: string;
  modelVersion: string;
  weightsSha256: string;
  weightsUri: string;
  datasetName: string;
  datasetDigestSha256: string;
  createdAt?: string;
}

export interface AIBOMGenerationResult {
  spdxId: string;
  schemaVersion: "3.0.0-AI";
  manifestJson: Record<string, unknown>;
  signedPayloadHash: string;
  ed25519Signature: string;
  signerPublicKeyHex: string;
}

export interface AIBOMVerificationInput extends AIBOMGenerationResult {
  modelId: string;
  weightsSha256: string;
  weightsUri: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH = /^[a-f0-9]{64}$/;
const SAFE_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;
const SAFE_VERSION = /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/;

function assertInput(input: AIBOMGenerationInput): void {
  if (!input || !UUID.test(input.modelId ?? "")) throw new TypeError("AIBOM_MODEL_ID_INVALID");
  if (!SAFE_NAME.test(input.modelName ?? "")) throw new TypeError("AIBOM_MODEL_NAME_INVALID");
  if (!SAFE_VERSION.test(input.modelVersion ?? "")) throw new TypeError("AIBOM_MODEL_VERSION_INVALID");
  if (!HASH.test(input.weightsSha256 ?? "")) throw new TypeError("AIBOM_WEIGHTS_DIGEST_INVALID");
  if (typeof input.weightsUri !== "string" || input.weightsUri.trim().length < 1 || input.weightsUri.length > 512) {
    throw new TypeError("AIBOM_WEIGHTS_URI_INVALID");
  }
  if (typeof input.datasetName !== "string" || input.datasetName.trim().length < 1 || input.datasetName.length > 128) {
    throw new TypeError("AIBOM_DATASET_NAME_INVALID");
  }
  if (!HASH.test(input.datasetDigestSha256 ?? "")) throw new TypeError("AIBOM_DATASET_DIGEST_INVALID");
}

export class AIBOMGenerator {
  public static canonicalize(obj: unknown): string {
    return canonicalJson(obj);
  }

  public static generateAIBOM(input: AIBOMGenerationInput, privateKeyPem: string): AIBOMGenerationResult {
    assertInput(input);
    if (typeof privateKeyPem !== "string" || privateKeyPem.trim().length < 80) throw new TypeError("AIBOM_SIGNING_KEY_INVALID");
    const createdAt = input.createdAt ?? new Date().toISOString();
    if (!Number.isFinite(Date.parse(createdAt))) throw new TypeError("AIBOM_CREATED_AT_INVALID");

    const spdxId = `SPDXRef-TAMV-Isabella-${input.modelName}-${input.modelVersion}`;
    const manifestJson: SPDX3AIBOMManifest = {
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
          "@id": `SPDXRef-Model-${input.weightsSha256.slice(0, 16)}`,
          "@type": "AiModel",
          name: input.modelName,
          version: input.modelVersion,
          checksums: [{ algorithm: "sha256", checksumValue: input.weightsSha256 }],
        },
        {
          "@id": `SPDXRef-Dataset-${input.datasetDigestSha256.slice(0, 16)}`,
          "@type": "Dataset",
          name: input.datasetName,
          checksums: [{ algorithm: "sha256", checksumValue: input.datasetDigestSha256 }],
        },
      ],
    };

    const payload = aibomSigningPayload({
      modelId: input.modelId,
      spdxId,
      schemaVersion: "3.0.0-AI",
      weightsSha256: input.weightsSha256,
      weightsUri: input.weightsUri,
      manifestJson,
    });
    const signedPayloadHash = sha256Hex(payload);
    const privateKey = createPrivateKey(privateKeyPem);
    const ed25519Signature = cryptoSign(null, Buffer.from(payload, "utf8"), privateKey).toString("base64");
    const publicDer = createPublicKey(privateKey).export({ format: "der", type: "spki" });
    const signerPublicKeyHex = publicDer.subarray(publicDer.length - 32).toString("hex");

    return {
      spdxId,
      schemaVersion: "3.0.0-AI",
      manifestJson,
      signedPayloadHash,
      ed25519Signature,
      signerPublicKeyHex,
    };
  }

  public static verifyAIBOM(input: AIBOMVerificationInput, trustedPublicKeyHex: string) {
    return verifyAibomSignature(
      {
        modelId: input.modelId,
        spdxId: input.spdxId,
        schemaVersion: input.schemaVersion,
        weightsSha256: input.weightsSha256,
        weightsUri: input.weightsUri,
        manifestJson: input.manifestJson,
        signedPayloadHash: input.signedPayloadHash,
        ed25519Signature: input.ed25519Signature,
        signerPublicKeyHex: input.signerPublicKeyHex,
      },
      trustedPublicKeyHex,
    );
  }
}
