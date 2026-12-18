import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("federation mesh treats only ENOENT as a new ledger", async () => {
  const source = await readFile(new URL("../../services/federation-node/src/mesh.mjs", import.meta.url), "utf8");
  assert.match(source, /catch \(error\)\s*\{[\s\S]*?if \(error\?\.code !== 'ENOENT'\) throw error;/u);
  assert.doesNotMatch(source, /catch\s*\{\s*\/\/ New ledger\./u);
});
