import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("declared Node runtime, CI toolchain and contributor docs stay aligned", () => {
  const packageJson = JSON.parse(read("../package.json"));
  const setupAction = read("../.github/actions/setup-tamv-toolchain/action.yml");
  const readme = read("../README.md");

  assert.equal(packageJson.engines?.node, "24.x", "package.json must declare the supported Node runtime");
  assert.match(setupAction, /default:\s*"24"/u, "CI toolchain must use Node 24 by default");
  assert.match(readme, /Node\.js 24\.x/u, "README must document Node 24");
  assert.doesNotMatch(readme, /Node\.js 22(?:\.x)?\b/u, "README must not advertise the stale Node 22 runtime");
  assert.equal(packageJson.packageManager, "pnpm@12.16.1", "package manager must remain pinned");
});
