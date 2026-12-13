import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const train = await readFile(new URL("../app/api/v1/isabella/ml/train/route.ts", import.meta.url), "utf8");
const approve = await readFile(new URL("../app/api/v1/isabella/ml/models/[id]/approve/route.ts", import.meta.url), "utf8");
const predict = await readFile(new URL("../app/api/v1/isabella/ml/predict/route.ts", import.meta.url), "utf8");
const auth = await readFile(new URL("../lib/isabella/ml-http.ts", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/0014_isabella_native_ml_registry.sql", import.meta.url), "utf8");
const consentMigration = await readFile(new URL("../migrations/0031_isabella_ml_training_consents.sql", import.meta.url), "utf8");
const docs = await readFile(new URL("../docs/architecture/isabella-native-ml-runtime.md", import.meta.url), "utf8");

test("ML operations use separate fail-closed training, review and inference credentials", () => {
  assert.match(train, /ISABELLA_ML_TRAIN_TOKEN/);
  assert.match(train, /enforcePublicRateLimit/);
  assert.match(train, /scope: "isabella-ml-train"/);
  assert.match(approve, /ISABELLA_ML_REVIEW_TOKEN/);
  assert.match(approve, /enforcePublicRateLimit/);
  assert.match(approve, /scope: "isabella-ml-review"/);
  assert.match(approve, /ISABELLA_ML_REVIEWER_ID/);
  assert.doesNotMatch(approve, /reviewerId: z\.string/);
  assert.match(predict, /ISABELLA_ML_INFERENCE_TOKEN/);
  assert.match(predict, /enforcePublicRateLimit/);
  assert.match(predict, /scope: "isabella-ml-inference"/);
  assert.match(auth, /timingSafeEqual/);
  assert.match(auth, /expected\.length < 32/);
  assert.match(train, /consentReferenceVerified: true/);
  assert.match(train, /TRAINING_CONSENT_NOT_VERIFIED/);
  assert.match(train, /hashNativeMLDataset/);
});

test("model registry persists provenance, artifact hashes, status and review metadata", () => {
  for (const field of ["territory_id", "consent_ref", "dataset_hash", "model_hash", "model_artifact", "metrics", "reviewed_by", "review_rationale", "reviewed_at"]) {
    assert.ok(migration.includes(field), "missing registry field: " + field);
  }
  assert.match(migration, /PENDING_REVIEW/);
  assert.match(migration, /APPROVED/);
});

test("inference can load approved artifacts only and model review is transactional", () => {
  assert.match(predict, /status = 'APPROVED'/);
  assert.match(approve, /BEGIN/);
  assert.match(approve, /FOR UPDATE/);
  assert.match(approve, /COMMIT/);
  assert.match(approve, /ROLLBACK/);
});

test("training consent is server-verified against the exact dataset hash and scope", () => {
  for (const field of ["consent_ref", "territory_id", "dataset_id", "dataset_sha256", "consent_evidence_sha256", "verified_by", "expires_at", "revoked_at"]) {
    assert.ok(consentMigration.includes(field), "missing consent authority field: " + field);
  }
  assert.match(train, /dataset_sha256 = \$4/);
  assert.match(train, /status = 'granted'/);
  assert.match(train, /revoked_at IS NULL/);
  assert.ok(train.indexOf("TRAINING_CONSENT_NOT_VERIFIED") < train.indexOf("const result = trainBinaryClassifier("));
  assert.match(docs, /registro de consentimiento activo/i);
});
