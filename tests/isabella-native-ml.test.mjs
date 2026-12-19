import assert from "node:assert/strict";
import test from "node:test";
import {
  NativeMLPolicyError,
  NativeMLValidationError,
  approveNativeMLModel,
  assessFeatureDrift,
  evaluateBinaryClassifier,
  hashNativeMLDataset,
  predictBinaryClassifier,
  trainBinaryClassifier,
} from "../lib/isabella/native-ml.ts";
import { fitNativeTextVectorizer, transformNativeText, NativeTextVectorizerError } from "../lib/isabella/text-vectorizer.ts";

const dataset = () => ({
  territoryId: "tamv-hidalgo",
  datasetId: "demo-binary-v1",
  consentRef: "consent-fixture-001",
  trainingAuthorized: true,
  featureNames: ["signal"],
  X: Array.from({ length: 40 }, (_, i) => [i - 20]),
  y: Array.from({ length: 40 }, (_, i) => (i - 20 > 0 ? 1 : 0)),
});

test("training requires explicit authorization and consent reference", () => {
  const input = dataset();
  input.trainingAuthorized = false;
  assert.throws(() => trainBinaryClassifier(input), (error) => error instanceof NativeMLPolicyError && error.code === "TRAINING_NOT_AUTHORIZED");
});

test("trains logistic regression and keeps candidate pending human review", () => {
  const result = trainBinaryClassifier(dataset(), { epochs: 400 });
  assert.equal(result.model.algorithm, "standardized-logistic-regression");
  assert.equal(result.model.status, "PENDING_REVIEW");
  assert.equal(result.deploymentEligible, false);
  assert.equal(result.reason, "HUMAN_REVIEW_REQUIRED");
  assert.equal(result.trainingRows + result.validationRows, 40);
  assert.ok(result.validation.evaluatedRows > 0);
  assert.ok(result.validation.accuracy >= 0.75, JSON.stringify(result.validation));
  assert.match(result.datasetHash, /^[0-9a-f]{64}$/);
  assert.match(result.model.modelHash, /^[0-9a-f]{64}$/);
});

test("candidate cannot serve predictions before approval", () => {
  const candidate = trainBinaryClassifier(dataset()).model;
  assert.throws(() => predictBinaryClassifier(candidate, [[-3], [3]]), (error) => error instanceof NativeMLPolicyError && error.code === "MODEL_NOT_APPROVED");
});

test("review approves a hash-bound artifact and inference works", () => {
  const candidate = trainBinaryClassifier(dataset(), { epochs: 400 }).model;
  const approved = approveNativeMLModel(candidate, {
    reviewerId: "reviewer-001",
    rationale: "Validation reviewed against the documented binary classification use case.",
    approvedAt: "2026-12-01T12:00:00.000Z",
  });
  assert.equal(approved.status, "APPROVED");
  assert.ok(approved.approval?.approvalHash);
  const predictions = predictBinaryClassifier(approved, [[-10], [10]]);
  assert.equal(predictions.length, 2);
  assert.equal(predictions[0].label, 0);
  assert.equal(predictions[1].label, 1);
  assert.ok(predictions.every((item) => item.modelHash === approved.modelHash));
});

test("rejects malformed schemas, labels and non-finite features", () => {
  const mismatch = dataset();
  mismatch.X[0] = [1, 2];
  assert.throws(() => trainBinaryClassifier(mismatch), (error) => error instanceof NativeMLValidationError && error.code === "FEATURE_SCHEMA_MISMATCH");
  const nonFinite = dataset();
  nonFinite.X[0] = [Number.NaN];
  assert.throws(() => trainBinaryClassifier(nonFinite), NativeMLValidationError);
  const badLabels = dataset();
  badLabels.y[0] = 2;
  assert.throws(() => trainBinaryClassifier(badLabels), (error) => error instanceof NativeMLValidationError && error.code === "LABELS_INVALID");
});

test("detects feature distribution shift", () => {
  const reference = Array.from({ length: 20 }, (_, i) => [i / 20, (i % 3) / 3]);
  const current = Array.from({ length: 20 }, (_, i) => [10 + i / 20, (i % 3) / 3]);
  const result = assessFeatureDrift(reference, current);
  assert.equal(result.driftDetected, true);
  assert.equal(result.features[0].drift, true);
  assert.equal(result.features[1].drift, false);
});

test("tampered model artifacts fail hash verification", () => {
  const candidate = trainBinaryClassifier(dataset()).model;
  const approved = approveNativeMLModel(candidate, {
    reviewerId: "reviewer-001",
    rationale: "Review complete with acceptable validation results.",
  });
  const tampered = { ...approved, weights: approved.weights.map((weight) => weight + 1) };
  assert.throws(() => predictBinaryClassifier(tampered, [[0]]), (error) => error instanceof NativeMLValidationError && error.code === "MODEL_HASH_MISMATCH");
});

test("canonical consent dataset hash is stable and bound to territory, dataset, features, values and labels", () => {
  const input = dataset();
  const hash = hashNativeMLDataset(input);
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(hashNativeMLDataset(dataset()), hash);

  const changedLabel = dataset();
  changedLabel.y[0] = changedLabel.y[0] === 0 ? 1 : 0;
  assert.notEqual(hashNativeMLDataset(changedLabel), hash);

  const changedTerritory = dataset();
  changedTerritory.territoryId = "tamv-other";
  assert.notEqual(hashNativeMLDataset(changedTerritory), hash);
});

test("native TF-IDF vectorization is deterministic and yields model-ready bounded features", () => {
  const trainingTexts = [
    "Gobernanza responsable de inteligencia artificial",
    "La gobernanza requiere evidencia y revisión humana",
    "Aprendizaje automático con datos autorizados",
  ];
  const first = fitNativeTextVectorizer(trainingTexts, 8);
  const second = fitNativeTextVectorizer(trainingTexts, 8);
  assert.deepEqual(first, second);
  assert.match(first.vectorizerHash, /^[0-9a-f]{64}$/);
  const vectors = transformNativeText(first, ["GOBERNANZA responsable", "tema completamente distinto"]);
  assert.equal(vectors.length, 2);
  assert.equal(vectors[0].length, first.vocabulary.length);
  assert.ok(vectors[0].every((value) => Number.isFinite(value) && value >= 0));
  assert.ok(Math.abs(Math.sqrt(vectors[0].reduce((sum, value) => sum + value ** 2, 0)) - 1) < 1e-12);
  assert.ok(vectors[1].every((value) => value === 0));
});

test("native TF-IDF rejects oversized vocabulary requests and tampered artifacts", () => {
  assert.throws(() => fitNativeTextVectorizer(["texto"], 65), (error) => error instanceof NativeTextVectorizerError && error.code === "FEATURE_LIMIT_INVALID");
  const fitted = fitNativeTextVectorizer(["datos limpios", "evidencia verificable"]);
  const tampered = { ...fitted, corpusHash: "0".repeat(64) };
  assert.throws(() => transformNativeText(tampered, ["evidencia"]), (error) => error instanceof NativeTextVectorizerError && error.code === "VECTORIZER_HASH_MISMATCH");
  const malformed = { ...fitted, vocabulary: [null] };
  assert.throws(() => transformNativeText(malformed, ["evidencia"]), (error) => error instanceof NativeTextVectorizerError && error.code === "VECTORIZER_SCHEMA_INVALID");
});


test("evaluates only human-approved models and validates evaluation labels", () => {
  const trained = trainBinaryClassifier(dataset(), { epochs: 400 });
  assert.throws(() => evaluateBinaryClassifier(trained.model, [[0]], [0]), (error) => error instanceof NativeMLPolicyError && error.code === "MODEL_NOT_APPROVED");
  const approved = approveNativeMLModel(trained.model, { reviewerId: "reviewer-ml-01", rationale: "Validation fixture approved for the isolated unit test." });
  const result = evaluateBinaryClassifier(approved, [[-10], [10]], [0, 1]);
  assert.equal(result.evaluatedRows, 2);
  assert.ok(result.accuracy >= 0 && result.accuracy <= 1);
  assert.throws(() => evaluateBinaryClassifier(approved, [[0], [1]], [0]), (error) => error instanceof NativeMLValidationError && error.code === "LABELS_INVALID");
});
