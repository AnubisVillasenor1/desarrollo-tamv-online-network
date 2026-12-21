import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");

test("production lockfile keeps cross-spawn above the patched release", () => {
  const lock = read("pnpm-lock.yaml");
  const workspace = read("pnpm-workspace.yaml");

  assert.match(workspace, /"cross-spawn@<7\.1\.0": 7\.1\.2/);

  const versions = [...lock.matchAll(/^ {2}cross-spawn@([^:]+):$/gm)].map((match) => match[1]);
  assert.ok(versions.length > 0, "cross-spawn must remain declared in the lockfile");

  for (const version of new Set(versions)) {
    const [major, minor, patch] = version.split(".").map(Number);
    const atLeastPatched = major > 7
      || (major === 7 && (minor > 1 || (minor === 1 && patch >= 0)));
    assert.ok(atLeastPatched, `cross-spawn ${version} is below the patched 7.1.0 release`);
  }

  assert.doesNotMatch(lock, /cross-spawn@7\.0\./);
});

test("React package versions and pnpm lockfile importers stay aligned", () => {
  const pkg = JSON.parse(read("package.json"));
  const lock = read("pnpm-lock.yaml");

  assert.equal(pkg.packageManager, "pnpm@12.16.1");
  assert.equal(pkg.dependencies.react, "19.3.1");
  assert.equal(pkg.dependencies["react-dom"], "19.3.1");

  assert.match(lock, /react:\n\s+specifier: 19\.3\.1\n\s+version: 19\.3\.1/);
  assert.match(lock, /react-dom:\n\s+specifier: 19\.3\.1\n\s+version: 19\.3\.1\(react@19\.3\.1\)/);
  assert.match(lock, /^ {2}react@19\.3\.1:$/m);
  assert.match(lock, /^ {2}react-dom@19\.3\.1:$/m);
  assert.doesNotMatch(lock, /react@19\.2\.4/);
});
