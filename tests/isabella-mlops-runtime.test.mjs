import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

import { AIBOMGenerator } from "../lib/isabella/aibom-generator.ts";
import { DriftDetector } from "../lib/isabella/drift-detector.ts";
import { HeartbeatIntegration } from "../lib/isabella/heartbeat-integration.ts";
import { MLOpsWorker } from "../lib/isabella/mlops-worker.ts";
import { PolicyEvaluator } from "../lib/isabella/policy-evaluator.ts";
import { SVPGate } from "../lib/isabella/svp-execution-gate.ts";
import {
  buildWatermarkReceipt,
  decodeZeroWidth,
  embedWatermark,
  encodeZeroWidth,
  extractWatermark,
  stripZeroWidth,
  verifyDocumentWatermark,
} from "../lib/isabella/watermark.ts";

function keyPair() {
  const pair = generateKeyPairSync("ed25519");
  const der = pair.publicKey.export({ type: "spki", format: "der" });
  return { privateKey: pair.privateKey, privateKeyPem: pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString(), publicKeyHex: der.subarray(der.length - 32).toString("hex") };
}

const MODEL_ID = "18d2a0ae-16b9-4f6e-8c0d-df3f02c3e708";
const WEIGHTS = "a".repeat(64);
const DATASET = "b".repeat(64);

test("AIBOMGenerator signs a JSON-LD manifest that the governed verifier accepts", () => {
  const keys = keyPair();
  const generated = AIBOMGenerator.generateAIBOM(
    {
      modelId: MODEL_ID,
      modelName: "isabella-risk",
      modelVersion: "1.0.0",
      weightsSha256: WEIGHTS,
      weightsUri: "tamv-db://isabella_ml_models/native-1",
      datasetName: "territorio-rdm",
      datasetDigestSha256: DATASET,
    },
    keys.privateKeyPem,
  );
  assert.equal(generated.schemaVersion, "3.0.0-AI");
  assert.equal(generated.signerPublicKeyHex, keys.publicKeyHex);
  assert.match(generated.signedPayloadHash, /^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(generated.manifestJson["@graph"]));
  const verified = AIBOMGenerator.verifyAIBOM(
    { ...generated, modelId: MODEL_ID, weightsSha256: WEIGHTS, weightsUri: "tamv-db://isabella_ml_models/native-1" },
    keys.publicKeyHex,
  );
  assert.equal(verified.ok, true);
  const tampered = AIBOMGenerator.verifyAIBOM(
    { ...generated, modelId: MODEL_ID, weightsSha256: "c".repeat(64), weightsUri: "tamv-db://isabella_ml_models/native-1" },
    keys.publicKeyHex,
  );
  assert.equal(tampered.ok, false);
  assert.throws(() => AIBOMGenerator.generateAIBOM({ modelId: "not-a-uuid", modelName: "x", modelVersion: "1", weightsSha256: WEIGHTS, weightsUri: "u", datasetName: "d", datasetDigestSha256: DATASET }, keys.privateKeyPem), /AIBOM_MODEL_ID_INVALID/);
});

test("PolicyEvaluator multiplies all five factors and fails closed on heartbeat or drift", () => {
  const safe = { identityVerified: true, authorityGranted: true, policyCompliant: true, evidenceValidated: true, safetyPassed: true, heartbeatAgeSeconds: 30, psiScore: 0.1 };
  const allowed = PolicyEvaluator.evaluate(safe);
  assert.equal(allowed.allow, true);
  assert.equal(allowed.allowProduct, 1);
  assert.equal(allowed.failedFactor, undefined);
  assert.equal(allowed.equation, "ALLOW = 1 × 1 × 1 × 1 × 1 = 1");

  const stale = PolicyEvaluator.evaluate({ ...safe, heartbeatAgeSeconds: 121 });
  assert.equal(stale.allow, false);
  assert.equal(stale.failedFactor, "SAFETY");
  assert.ok(stale.reasons.includes("HEARTBEAT_STALE_OR_INVALID"));

  const drifted = PolicyEvaluator.evaluate({ ...safe, psiScore: 0.26 });
  assert.equal(drifted.allow, false);
  assert.ok(drifted.reasons.includes("DRIFT_THRESHOLD_EXCEEDED"));

  const noEvidence = PolicyEvaluator.evaluate({ ...safe, evidenceValidated: false });
  assert.equal(noEvidence.allow, false);
  assert.equal(noEvidence.failedFactor, "EVIDENCE");
  assert.equal(noEvidence.allowProduct, 0);
});

test("DriftDetector flags a shifted feature and preserves a stable one", () => {
  const reference = Array.from({ length: 100 }, (_, index) => index / 100);
  const shifted = Array.from({ length: 100 }, (_, index) => 5 + index / 100);
  const stable = [...reference].reverse();
  const shiftedResult = DriftDetector.analyzeDrift(reference, shifted);
  assert.equal(shiftedResult.driftDetected, true);
  assert.ok(shiftedResult.psiScore >= 0.25);
  assert.ok(shiftedResult.ksStatistic > 0.9);
  const stableResult = DriftDetector.analyzeDrift(reference, stable);
  assert.equal(stableResult.driftDetected, false);
  assert.ok(Number.isFinite(stableResult.ksPValue));
  assert.throws(() => DriftDetector.calculatePSI([], [1]), /DRIFT_REFERENCE_SAMPLE_EMPTY/);
});

test("SVPGate approves a clean payload and rejects air-gap, memory and AST violations", () => {
  const clean = SVPGate.validateExecution({ airGapVerified: true, memoryLimitMb: 2048, allocatedMemoryMb: 512, promptOrPayload: "clasifica el riesgo del territorio" });
  assert.equal(clean.approved, true);
  assert.equal(clean.reason, "SVP Approved");
  const noAirGap = SVPGate.validateExecution({ airGapVerified: false, memoryLimitMb: 2048, allocatedMemoryMb: 512, promptOrPayload: "texto" });
  assert.equal(noAirGap.approved, false);
  const overMemory = SVPGate.validateExecution({ airGapVerified: true, memoryLimitMb: 512, allocatedMemoryMb: 1024, promptOrPayload: "texto" });
  assert.equal(overMemory.approved, false);
  const unsafe = SVPGate.validateExecution({ airGapVerified: true, memoryLimitMb: 2048, allocatedMemoryMb: 512, promptOrPayload: "eval('1+1')" });
  assert.equal(unsafe.approved, false);
  assert.ok(unsafe.violations.includes("NO_UNSAFE_DYNAMIC_EXEC"));
});

test("ILWP zero-width watermark round-trips and verifies authentic, tampered and absent documents", () => {
  const keys = keyPair();
  const documentText = "Informe soberano de Isabella sobre el territorio.";
  const receipt = buildWatermarkReceipt({ documentText, msrTxId: "MSR-TX-20261218-994821" }, keys.privateKeyPem);
  const embedded = embedWatermark(documentText, receipt);
  assert.equal(stripZeroWidth(embedded), documentText);
  assert.equal(decodeZeroWidth(encodeZeroWidth("hola")), "hola");
  assert.deepEqual(extractWatermark(embedded), receipt);

  const authentic = verifyDocumentWatermark(embedded, keys.publicKeyHex);
  assert.equal(authentic.verdict, "AUTHENTIC");
  assert.equal(authentic.computedDocSha256, receipt.docSha256);

  const tampered = verifyDocumentWatermark(embedded.replace("territorio", "territorio alterado"), keys.publicKeyHex);
  assert.equal(tampered.verdict, "TAMPERED");

  const absent = verifyDocumentWatermark(documentText, keys.publicKeyHex);
  assert.equal(absent.verdict, "NOT_GENERATED_BY_ISABELLA");

  const wrongKey = verifyDocumentWatermark(embedded, "f".repeat(64));
  assert.equal(wrongKey.verdict, "SIGNATURE_INVALID");
});

test("HeartbeatIntegration reports operational only with fresh nodes and fails closed when empty", () => {
  const integration = new HeartbeatIntegration();
  assert.equal(integration.checkCircuitBreaker(1_000_000).operational, false);
  integration.recordHeartbeat("tamv-f1-node", "F1", 1_000_000);
  integration.recordHeartbeat("tamv-f2-node", "F2", 1_000_000);
  const fresh = integration.checkCircuitBreaker(1_060_000);
  assert.equal(fresh.operational, true);
  assert.deepEqual(fresh.freshNodes.sort(), ["tamv-f1-node", "tamv-f2-node"]);
  const stale = integration.checkCircuitBreaker(1_200_000);
  assert.equal(stale.operational, false);
  assert.deepEqual(stale.staleNodes.sort(), ["tamv-f1-node", "tamv-f2-node"]);
  assert.equal(integration.getHeartbeatAgeSeconds("tamv-f1-node", 1_030_000), 30);
  assert.throws(() => integration.recordHeartbeat("x", "F9", 1), /HEARTBEAT_NODE_ID_INVALID|HEARTBEAT_FEDERATION_INVALID/);
});

function mockClient(responses) {
  const calls = [];
  return {
    calls,
    async query(text, values) {
      calls.push({ text, values });
      return responses.shift() ?? { rowCount: 0, rows: [] };
    },
  };
}

test("MLOpsWorker claims, completes and fails durable jobs with lease fencing", async () => {
  const claimedJob = { id: "job-1", job_type: "TRAIN", model_id: null, payload: { datasetId: "d1" }, attempts: 1, max_attempts: 5, lease_owner: "worker-1", lease_token: "token-1", leased_until: "2026-12-18T20:00:00.000Z" };
  const claimClient = mockClient([{ rowCount: 0, rows: [] }, { rowCount: 1, rows: [claimedJob] }]);
  const claimed = await MLOpsWorker.claimNextJob(claimClient, "worker-1", 90);
  assert.deepEqual(claimed, claimedJob);
  assert.match(claimClient.calls[1].text, /FOR UPDATE SKIP LOCKED/);

  const completeClient = mockClient([{ rowCount: 1, rows: [{ id: "job-1", job_type: "TRAIN", model_id: null, payload: {}, result_sha256: "d".repeat(64) }] }]);
  const completed = await MLOpsWorker.completeJob(completeClient, { jobId: "job-1", workerId: "worker-1", leaseToken: "token-1", result: { ok: true } });
  assert.equal(completed.receiptHash, null);
  assert.match(completeClient.calls[0].text, /lease_token=\$3/);

  const lostClient = mockClient([{ rowCount: 0, rows: [] }]);
  await assert.rejects(() => MLOpsWorker.completeJob(lostClient, { jobId: "job-1", workerId: "worker-1", leaseToken: "token-1", result: {} }), /ML_JOB_LEASE_LOST/);

  const failClient = mockClient([{ rowCount: 1, rows: [{ id: "job-1", status: "PENDING", attempts: 1, max_attempts: 5, scheduled_at: "2026-12-18T20:00:00.000Z" }] }]);
  const failed = await MLOpsWorker.failJob(failClient, { jobId: "job-1", workerId: "worker-1", leaseToken: "token-1", errorCode: "ML_EXECUTOR_500" });
  assert.equal(failed.status, "PENDING");
  await assert.rejects(() => MLOpsWorker.failJob(mockClient([]), { jobId: "job-1", workerId: "worker-1", leaseToken: "token-1", errorCode: "bad code" }), /ML_WORKER_ERROR_CODE_INVALID/);
});

test("v2 MSR Isabella route enforces actor signature, ALLOW policy, SVP gate and receipt", async () => {
  const route = await readFile(new URL("../app/api/v2/msr/isabella/route.ts", import.meta.url), "utf8");
  assert.match(route, /ISABELLA_ML_INFERENCE_TOKEN/);
  assert.match(route, /verifyEd25519Signature/);
  assert.match(route, /PolicyEvaluator\.evaluate/);
  assert.match(route, /SVPGate\.validateExecution/);
  assert.match(route, /inspectMLOpsOperationalSafety/);
  assert.match(route, /FAIL_CLOSED_REJECTED/);
  assert.match(route, /GOVERNED_PRODUCTION_MODEL_REQUIRED/);
  assert.match(route, /appendMLReceipt/);
  assert.match(route, /predictBinaryClassifier/);
});

test("verify-document route verifies ILWP watermarks and fails closed without a trust key", async () => {
  const route = await readFile(new URL("../app/api/v2/msr/verify-document/route.ts", import.meta.url), "utf8");
  assert.match(route, /verifyDocumentWatermark/);
  assert.match(route, /WATERMARK_TRUST_KEY_NOT_CONFIGURED/);
  assert.match(route, /ISABELLA_WATERMARK_PUBLIC_KEY_HEX/);
});

test("actor signature helper verifies the canonical MSR inference payload", async () => {
  const { canonicalJson, verifyEd25519Signature } = await import("../lib/isabella/mlops-crypto.ts");
  const keys = keyPair();
  const payload = canonicalJson({ schema: "tamv.isabella.msr-inference.v1", modelId: MODEL_ID, prompt: "hola", actorId: "actor-1" });
  const signature = sign(null, Buffer.from(payload, "utf8"), keys.privateKey).toString("base64");
  assert.equal(verifyEd25519Signature(payload, signature, keys.publicKeyHex), true);
  assert.equal(verifyEd25519Signature(payload + "x", signature, keys.publicKeyHex), false);
  assert.equal(verifyEd25519Signature(payload, signature, "not-a-key"), false);
});
