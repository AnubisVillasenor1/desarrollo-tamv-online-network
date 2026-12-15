import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const verifierPath = fileURLToPath(new URL("../scripts/check-auth0-agent-skill.mjs", import.meta.url));
const skillFiles = {
  "SKILL.md": "---\nname: auth0\nlicense: Apache-2.0\nversion: 2.10.0\n---\nPinned skill fixture.\n",
  "agents/openai.yaml": "interface: {}\n",
  "references/framework-nextjs/index.md": "Next.js guidance.\n",
  "references/tooling-vercel/index.md": "Vercel guidance.\n",
  "references/pattern-security/index.md": "Security guidance.\n",
  "references/pattern-token-handling/index.md": "Token guidance.\n",
  "references/pattern-common-errors/index.md": "Common errors.\n",
  "references/tooling-cli/index.md": "CLI guidance.\n",
};
const expected = {
  source: "https://github.com/auth0/agent-skills",
  upstreamCommit: "adac23a644848d902d3d40e38a9ed0e6ac0beb8d",
  skill: "auth0",
  version: "2.10.0",
  license: "Apache-2.0",
  cliVersion: "1.11.0",
  installMode: "copy",
  verifiedAgainstUpstream: true,
};

async function fixture() {
  const cwd = await mkdtemp(join(tmpdir(), "tamv-auth0-skill-"));
  const root = join(cwd, ".agents/skills/auth0");
  await mkdir(root, { recursive: true });
  const hashes = {};
  for (const [relative, content] of Object.entries(skillFiles)) {
    const path = join(root, relative);
    await mkdir(join(path, ".."), { recursive: true });
    await writeFile(path, content);
    hashes[relative] = createHash("sha256").update(content).digest("hex");
  }
  await writeFile(join(root, ".tamv-provenance.json"), JSON.stringify({
    schemaVersion: 1,
    ...expected,
    files: hashes,
  }, null, 2) + "\n");
  return { cwd, root };
}

function runVerifier(cwd) {
  return spawnSync(process.execPath, [verifierPath], { cwd, encoding: "utf8" });
}

test("Auth0 skill verifier accepts a correctly pinned, hash-matched fixture", async () => {
  const { cwd } = await fixture();
  try {
    const result = runVerifier(cwd);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /"status": "verified"/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("Auth0 skill verifier rejects a modified skill file", async () => {
  const { cwd, root } = await fixture();
  try {
    await writeFile(join(root, "references/pattern-security/index.md"), "modified after install\n");
    const result = runVerifier(cwd);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /SHA-256 mismatch/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("Auth0 skill verifier rejects a provenance manifest with a different upstream commit", async () => {
  const { cwd, root } = await fixture();
  try {
    const path = join(root, ".tamv-provenance.json");
    const manifest = JSON.parse(await readFile(path, "utf8"));
    manifest.upstreamCommit = "0000000000000000000000000000000000000000";
    await writeFile(path, JSON.stringify(manifest, null, 2));
    const result = runVerifier(cwd);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Provenance mismatch for upstreamCommit/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
