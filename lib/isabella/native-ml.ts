import { createHash } from "node:crypto";

export type ModelStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED";
export type BinaryLabel = 0 | 1;

export interface NativeMLTrainingInput {
  territoryId: string;
  datasetId: string;
  consentRef: string;
  trainingAuthorized: boolean;
  featureNames: string[];
  X: number[][];
  y: BinaryLabel[];
}
export interface NativeMLConfig { epochs?: number; learningRate?: number; l2?: number; threshold?: number }
export interface NativeMLMetrics { accuracy: number; precision: number; recall: number; f1: number; logLoss: number; evaluatedRows: number }
export interface NativeMLModel {
  schemaVersion: 1;
  modelId: string;
  algorithm: "standardized-logistic-regression";
  version: "1.0.0";
  territoryId: string;
  datasetId: string;
  datasetHash: string;
  featureNames: string[];
  means: number[];
  scales: number[];
  weights: number[];
  bias: number;
  threshold: number;
  training: { epochs: number; learningRate: number; l2: number; rows: number; features: number };
  validation: NativeMLMetrics;
  status: ModelStatus;
  approval: null | { reviewerId: string; rationale: string; approvedAt: string; approvalHash: string };
  createdAt: string;
  modelHash: string;
}
export interface NativeMLTrainingResult {
  model: NativeMLModel; trainingRows: number; validationRows: number; datasetHash: string;
  validation: NativeMLMetrics; deploymentEligible: false; reason: "HUMAN_REVIEW_REQUIRED";
}
export interface NativeMLPrediction { probability: number; label: BinaryLabel; threshold: number; modelId: string; modelHash: string }

export class NativeMLValidationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "NativeMLValidationError";
    this.code = code;
  }
}
export class NativeMLPolicyError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "NativeMLPolicyError";
    this.code = code;
  }
}
function sha256(value: string): string { return createHash("sha256").update(value, "utf8").digest("hex"); }
function stable(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  const record = value as Record<string, unknown>;
  return "{" + Object.keys(record).sort().map((key) => JSON.stringify(key) + ":" + stable(record[key])).join(",") + "}";
}

export function hashNativeMLDataset(input: Pick<NativeMLTrainingInput, "territoryId" | "datasetId" | "featureNames" | "X" | "y">): string {
  return sha256(stable({
    territoryId: input.territoryId,
    datasetId: input.datasetId,
    featureNames: input.featureNames,
    X: input.X,
    y: input.y,
  }));
}
function assertFiniteMatrix(X: unknown, featureCount?: number): asserts X is number[][] {
  if (!Array.isArray(X) || X.length < 1 || X.length > 10_000) throw new NativeMLValidationError("DATASET_ROWS_INVALID", "Dataset must contain 1 to 10000 rows.");
  let width: number | undefined = featureCount;
  for (const row of X) {
    if (!Array.isArray(row) || row.length < 1 || row.length > 64) throw new NativeMLValidationError("FEATURES_INVALID", "Each row must contain 1 to 64 numeric features.");
    if (width === undefined) width = row.length;
    if (row.length !== width || !row.every((value) => typeof value === "number" && Number.isFinite(value))) {
      throw new NativeMLValidationError("FEATURE_SCHEMA_MISMATCH", "Rows must have the same feature count and finite numeric values.");
    }
  }
}
function sigmoid(value: number): number {
  if (value >= 0) { const z = Math.exp(-value); return 1 / (1 + z); }
  const z = Math.exp(value); return z / (1 + z);
}
function validateModel(model: NativeMLModel): void {
  if (!model || model.schemaVersion !== 1 || model.algorithm !== "standardized-logistic-regression") throw new NativeMLValidationError("MODEL_SCHEMA_INVALID", "Unsupported or malformed model artifact.");
  const width = model.featureNames.length;
  if (width < 1 || width > 64 || model.means.length !== width || model.scales.length !== width || model.weights.length !== width ||
      !model.means.every(Number.isFinite) || !model.scales.every((n) => Number.isFinite(n) && n > 0) ||
      !model.weights.every(Number.isFinite) || !Number.isFinite(model.bias) || !Number.isFinite(model.threshold) ||
      model.threshold <= 0 || model.threshold >= 1) throw new NativeMLValidationError("MODEL_PARAMETERS_INVALID", "Model parameters do not match its feature schema.");
  const { modelHash, ...hashed } = model;
  if (sha256(stable(hashed)) !== modelHash) throw new NativeMLValidationError("MODEL_HASH_MISMATCH", "Model artifact hash does not match its contents.");
}
function score(model: Pick<NativeMLModel, "means" | "scales" | "weights" | "bias">, row: number[]): number {
  let z = model.bias;
  for (let i = 0; i < row.length; i += 1) z += ((row[i] - model.means[i]) / model.scales[i]) * model.weights[i];
  return sigmoid(z);
}
function metrics(labels: BinaryLabel[], probabilities: number[], threshold: number): NativeMLMetrics {
  let tp = 0, fp = 0, fn = 0, correct = 0, loss = 0;
  for (let i = 0; i < labels.length; i += 1) {
    const y = labels[i], p = Math.min(1 - 1e-15, Math.max(1e-15, probabilities[i]));
    const prediction = p >= threshold ? 1 : 0;
    if (prediction === y) correct += 1;
    if (prediction === 1 && y === 1) tp += 1;
    if (prediction === 1 && y === 0) fp += 1;
    if (prediction === 0 && y === 1) fn += 1;
    loss += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));
  }
  const precision = tp + fp ? tp / (tp + fp) : 0, recall = tp + fn ? tp / (tp + fn) : 0;
  return { accuracy: correct / labels.length, precision, recall, f1: precision + recall ? 2 * precision * recall / (precision + recall) : 0, logLoss: loss / labels.length, evaluatedRows: labels.length };
}

export function trainBinaryClassifier(input: NativeMLTrainingInput, config: NativeMLConfig = {}): NativeMLTrainingResult {
  if (input.trainingAuthorized !== true || typeof input.consentRef !== "string" || input.consentRef.trim().length < 3) {
    throw new NativeMLPolicyError("TRAINING_NOT_AUTHORIZED", "Explicit training authorization and a consent reference are required.");
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/.test(input.territoryId) || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{2,127}$/.test(input.datasetId)) {
    throw new NativeMLValidationError("PROVENANCE_INVALID", "A valid territory ID and dataset ID are required.");
  }
  assertFiniteMatrix(input.X);
  if (!Array.isArray(input.y) || input.y.length !== input.X.length || !input.y.every((label) => label === 0 || label === 1)) {
    throw new NativeMLValidationError("LABELS_INVALID", "Labels must align with rows and contain only binary 0/1 values.");
  }
  const width = input.X[0].length;
  if (!Array.isArray(input.featureNames) || input.featureNames.length !== width ||
      !input.featureNames.every((name) => typeof name === "string" && name.trim().length > 0 && name.length <= 128) ||
      new Set(input.featureNames).size !== width) throw new NativeMLValidationError("FEATURE_NAMES_INVALID", "Unique feature names matching the dataset schema are required.");
  if (input.X.length < 10) throw new NativeMLValidationError("DATASET_TOO_SMALL", "At least 10 rows are required for a holdout evaluation.");
  const epochs = config.epochs ?? 250, learningRate = config.learningRate ?? 0.08, l2 = config.l2 ?? 0.001, threshold = config.threshold ?? 0.5;
  if (!Number.isInteger(epochs) || epochs < 1 || epochs > 2_000 || !Number.isFinite(learningRate) || learningRate <= 0 || learningRate > 1 ||
      !Number.isFinite(l2) || l2 < 0 || l2 > 10 || !Number.isFinite(threshold) || threshold <= 0 || threshold >= 1) {
    throw new NativeMLValidationError("HYPERPARAMETERS_INVALID", "Training hyperparameters are outside supported bounds.");
  }
  const trainIndexes: number[] = [], testIndexes: number[] = [];
  input.X.forEach((_, index) => (index % 5 === 0 ? testIndexes : trainIndexes).push(index));
  const trainLabels = trainIndexes.map((i) => input.y[i]), testLabels = testIndexes.map((i) => input.y[i]);
  if (new Set(trainLabels).size !== 2 || new Set(testLabels).size !== 2) throw new NativeMLValidationError("HOLDOUT_CLASS_BALANCE_INVALID", "Deterministic holdout must contain both classes in training and validation.");
  const trainX = trainIndexes.map((i) => input.X[i]);
  const means = Array.from({ length: width }, (_, j) => trainX.reduce((sum, row) => sum + row[j], 0) / trainX.length);
  const scales = Array.from({ length: width }, (_, j) => Math.sqrt(trainX.reduce((sum, row) => sum + (row[j] - means[j]) ** 2, 0) / trainX.length) || 1);
  const weights = new Array<number>(width).fill(0);
  let bias = 0;
  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const gradients = new Array<number>(width).fill(0);
    let biasGradient = 0;
    for (let r = 0; r < trainX.length; r += 1) {
      let z = bias;
      for (let j = 0; j < width; j += 1) z += ((trainX[r][j] - means[j]) / scales[j]) * weights[j];
      const error = sigmoid(z) - trainLabels[r];
      biasGradient += error;
      for (let j = 0; j < width; j += 1) gradients[j] += error * ((trainX[r][j] - means[j]) / scales[j]);
    }
    bias -= learningRate * biasGradient / trainX.length;
    for (let j = 0; j < width; j += 1) weights[j] -= learningRate * (gradients[j] / trainX.length + l2 * weights[j]);
  }
  const datasetHash = hashNativeMLDataset(input);
  const validation = metrics(testLabels, testIndexes.map((i) => score({ means, scales, weights, bias }, input.X[i])), threshold);
  const base = {
    schemaVersion: 1 as const, modelId: input.territoryId + ":binary-logistic:" + datasetHash.slice(0, 12) + ":" + sha256(stable({ epochs, learningRate, l2, threshold })).slice(0, 8),
    algorithm: "standardized-logistic-regression" as const, version: "1.0.0" as const, territoryId: input.territoryId,
    datasetId: input.datasetId, datasetHash, featureNames: [...input.featureNames], means, scales, weights, bias, threshold,
    training: { epochs, learningRate, l2, rows: trainX.length, features: width }, validation,
    status: "PENDING_REVIEW" as const, approval: null, createdAt: new Date().toISOString(),
  };
  const model: NativeMLModel = { ...base, modelHash: sha256(stable(base)) };
  return { model, trainingRows: trainIndexes.length, validationRows: testIndexes.length, datasetHash, validation, deploymentEligible: false, reason: "HUMAN_REVIEW_REQUIRED" };
}

export function approveNativeMLModel(candidate: NativeMLModel, review: { reviewerId: string; rationale: string; approvedAt?: string }): NativeMLModel {
  validateModel(candidate);
  if (candidate.status !== "PENDING_REVIEW") throw new NativeMLPolicyError("MODEL_NOT_PENDING", "Only a pending model can be reviewed.");
  if (typeof review.reviewerId !== "string" || review.reviewerId.trim().length < 3 || typeof review.rationale !== "string" || review.rationale.trim().length < 12) {
    throw new NativeMLValidationError("REVIEW_METADATA_INVALID", "Reviewer identity and a substantive rationale are required.");
  }
  const approvedAt = review.approvedAt ?? new Date().toISOString();
  if (!Number.isFinite(Date.parse(approvedAt))) throw new NativeMLValidationError("REVIEW_DATE_INVALID", "Approval timestamp must be valid.");
  const base = { ...candidate, status: "APPROVED" as const, approval: {
    reviewerId: review.reviewerId.trim(), rationale: review.rationale.trim(), approvedAt,
    approvalHash: sha256(stable({ modelHash: candidate.modelHash, reviewerId: review.reviewerId.trim(), rationale: review.rationale.trim(), approvedAt })),
  } };
  const { modelHash: _previousHash, ...hashed } = base;
  return { ...base, modelHash: sha256(stable(hashed)) };
}
export function rejectNativeMLModel(candidate: NativeMLModel, reviewerId: string, rationale: string): NativeMLModel {
  validateModel(candidate);
  if (candidate.status !== "PENDING_REVIEW") throw new NativeMLPolicyError("MODEL_NOT_PENDING", "Only a pending model can be rejected.");
  if (reviewerId.trim().length < 3 || rationale.trim().length < 12) throw new NativeMLValidationError("REVIEW_METADATA_INVALID", "Reviewer identity and rationale are required.");
  const base = { ...candidate, status: "REJECTED" as const, approval: null };
  const { modelHash: _previousHash, ...hashed } = base;
  return { ...base, modelHash: sha256(stable(hashed)) };
}
export function predictBinaryClassifier(model: NativeMLModel, X: number[][]): NativeMLPrediction[] {
  validateModel(model);
  if (model.status !== "APPROVED" || !model.approval) throw new NativeMLPolicyError("MODEL_NOT_APPROVED", "Only human-approved model artifacts can serve predictions.");
  assertFiniteMatrix(X, model.featureNames.length);
  return X.map((row) => {
    const probability = score(model, row);
    return { probability, label: probability >= model.threshold ? 1 : 0, threshold: model.threshold, modelId: model.modelId, modelHash: model.modelHash };
  });
}
export function evaluateBinaryClassifier(model: NativeMLModel, X: number[][], y: BinaryLabel[]): NativeMLMetrics {
  validateModel(model);
  if (model.status !== "APPROVED" || !model.approval) {
    throw new NativeMLPolicyError("MODEL_NOT_APPROVED", "Only human-approved model artifacts can be evaluated for governed MLOps.");
  }
  assertFiniteMatrix(X, model.featureNames.length);
  if (!Array.isArray(y) || y.length !== X.length || !y.every((label) => label === 0 || label === 1)) {
    throw new NativeMLValidationError("LABELS_INVALID", "Evaluation labels must match the feature rows and be binary.");
  }
  return metrics(y, X.map((row) => score(model, row)), model.threshold);
}

export function assessFeatureDrift(reference: number[][], current: number[][], threshold = 0.25) {
  assertFiniteMatrix(reference);
  assertFiniteMatrix(current, reference[0].length);
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 10) throw new NativeMLValidationError("DRIFT_THRESHOLD_INVALID", "Drift threshold must be in (0, 10].");
  const features = reference[0].map((_, index) => {
    const mean = (rows: number[][]) => rows.reduce((sum, row) => sum + row[index], 0) / rows.length;
    const refMean = mean(reference), currentMean = mean(current);
    const variance = reference.reduce((sum, row) => sum + (row[index] - refMean) ** 2, 0) / reference.length;
    const standardizedShift = Math.abs(currentMean - refMean) / (Math.sqrt(variance) || 1);
    return { index, referenceMean: refMean, currentMean, standardizedShift, drift: standardizedShift >= threshold };
  });
  return { driftDetected: features.some((feature) => feature.drift), features };
}
