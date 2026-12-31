import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("external source registry is valid and excludes secrets/binaries by policy", async () => {
  const raw = await readFile(new URL("../data/federation/external-sources.json", import.meta.url), "utf8");
  const data = JSON.parse(raw);
  assert.equal(data.policy.importSecrets, "forbidden");
  assert.equal(data.policy.importBinaries, "forbidden-without-pii-review");
  assert.ok(Array.isArray(data.sources));
  assert.equal(data.sources.length, 6);
  for (const s of data.sources) {
    assert.ok(typeof s.repo === "string" && s.repo.includes("/"));
    assert.ok(typeof s.url === "string" && s.url.startsWith("https://"));
    assert.ok(Array.isArray(s.imported));
    assert.ok(Array.isArray(s.excluded));
    // no secret values
    assert.equal("env" in s, false);
    assert.equal("token" in s, false);
  }
});
