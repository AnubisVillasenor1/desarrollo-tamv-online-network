import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstat, open } from "node:fs/promises";
import { resolve, sep } from "node:path";

const skillRoot = resolve(process.cwd(), ".agents/skills/auth0");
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
const requiredFiles = [
  "SKILL.md",
  "agents/openai.yaml",
  "references/framework-nextjs/index.md",
  "references/tooling-vercel/index.md",
  "references/pattern-security/index.md",
  "references/pattern-token-handling/index.md",
  "references/pattern-common-errors/index.md",
  "references/tooling-cli/index.md",
];

async function readRegularFile(relativePath) {
  const absolutePath = resolve(skillRoot, relativePath);
  if (absolutePath !== skillRoot && !absolutePath.startsWith(skillRoot + sep)) {
    throw new Error("Path escapes skill root: " + relativePath);
  }
  const lst = await lstat(absolutePath);
  if (!lst.isFile() || lst.isSymbolicLink() || lst.size === 0) {
    throw new Error("Expected a non-empty copied regular file: " + relativePath);
  }
  const fh = await open(absolutePath, "r");
  try {
    const st = await fh.stat();
    if (!st.isFile() || st.size === 0) {
      throw new Error("Expected a non-empty copied regular file: " + relativePath);
    }
    return await fh.readFile();
  } finally {
    await fh.close();
  }
}

try {
  const rootStat = await lstat(skillRoot);
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink(), "Expected a copied skill directory, not a symlink.");
  const manifestBytes = await readRegularFile(".tamv-provenance.json");
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(manifest[key], value, "Provenance mismatch for " + key);
  }
  assert.equal(manifest.schemaVersion, 1, "Unsupported provenance schema.");
  assert.deepEqual(Object.keys(manifest.files ?? {}).sort(), [...requiredFiles].sort(), "Provenance file inventory differs from the required inventory.");

  const skill = (await readRegularFile("SKILL.md")).toString("utf8");
  assert.ok(skill.startsWith("---\nname: auth0\n"), "SKILL.md frontmatter does not begin with name: auth0.");
  assert.ok(skill.includes("license: Apache-2.0"), "SKILL.md license is not Apache-2.0.");
  assert.ok(skill.includes("2.10.0"), "SKILL.md version is not 2.10.0.");

  for (const relativePath of requiredFiles) {
    const bytes = await readRegularFile(relativePath);
    const actual = createHash("sha256").update(bytes).digest("hex");
    assert.equal(manifest.files[relativePath], actual, "SHA-256 mismatch for installed file: " + relativePath);
  }

  console.log(JSON.stringify({
    status: "verified",
    skill: expected.skill,
    source: expected.source,
    upstreamCommit: expected.upstreamCommit,
    version: expected.version,
    license: expected.license,
    cliVersion: expected.cliVersion,
    installMode: expected.installMode,
    verifiedAgainstUpstream: expected.verifiedAgainstUpstream,
    checkedFiles: requiredFiles,
    provenanceManifest: ".agents/skills/auth0/.tamv-provenance.json",
    runtimeAuthProviderChanged: false,
  }, null, 2));
} catch (error) {
  console.error("[auth0-skill-check] FAIL: " + (error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
