import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("governed registry UUID is explicitly linked to the native artifact ID", async () => {
  const [migration, schema, registry, predict, promote, evaluate] = await Promise.all([
    read("../migrations/0056_isabella_ml_native_artifact_link.sql"),
    read("../lib/db/schema/isabella-ml.ts"),
    read("../app/api/v1/isabella/ml/registry/route.ts"),
    read("../app/api/v1/isabella/ml/predict/route.ts"),
    read("../app/api/v1/isabella/ml/models/[id]/promote/route.ts"),
    read("../app/api/v1/isabella/ml/evaluate/route.ts"),
  ]);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS native_model_id varchar\(180\)/);
  assert.match(schema, /nativeModelId: varchar\("native_model_id"/);
  assert.match(registry, /nativeModelId:z\.string\(\)/);
  assert.match(registry, /INSERT INTO public\.isabella_models \(id,native_model_id,/);
  assert.match(predict, /governed\.rows\[0\]\.native_model_id/);
  assert.match(promote, /model\.native_model_id/);
  assert.match(evaluate, /n\.model_id = m\.native_model_id/);
});
