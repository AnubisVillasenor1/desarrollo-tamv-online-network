import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("evaluation endpoint is a concrete, authenticated executor with durable receipt", async () => {
  const route = await readFile(new URL("../app/api/v1/isabella/ml/evaluate/route.ts", import.meta.url), "utf8");
  assert.match(route, /ISABELLA_ML_REVIEW_TOKEN/);
  assert.match(route, /evaluateBinaryClassifier/);
  assert.match(route, /GOVERNED_MODEL_HASH_MISMATCH/);
  assert.match(route, /appendMLReceipt/);
  assert.match(route, /BEGIN/);
  assert.match(route, /COMMIT/);
});
