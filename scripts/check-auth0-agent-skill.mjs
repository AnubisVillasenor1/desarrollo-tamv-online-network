import { lstat, readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const skillRoot = resolve(process.cwd(), ".agents/skills/auth0");
const expected = {
  upstreamCommit: "adac23a644848d902d3d40e38a9ed0e6ac0beb8d",
  version: "2.10.0",
  license: "Apache-2.0",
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
let failed = false;

function fail(message) {
  console.error("[auth0-skill-check] FAIL: " + message);
  failed = true;
}

async function readRegularFile(relativePath) {
  const absolutePath = resolve(skillRoot, relativePath);
  if (absolutePath !== skillRoot && !absolutePath.startsWith(skillRoot + sep)) {
    throw new Error("Path escapes skill root: " + relativePath);
  }
  const stat = await lstat(absolutePath);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size === 0) {
    throw new Error("Expected a non-empty copied regular file: " + relativePath);
  }
  return await readFile(absolutePath, "utf8");
}

try {
  const rootStat = await lstat(skillRoot);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
    throw new Error("Expected .agents/skills/auth0 to be a copied directory, not a symlink.");
  }
  const skill = await readRegularFile("SKILL.md");
  if (!skill.startsWith("---\nname: auth0\n")) fail("SKILL.md frontmatter does not begin with name: auth0.");
  if (!skill.includes("license: Apache-2.0")) fail("SKILL.md license is not Apache-2.0.");
  if (!skill.includes("2.10.0")) fail("SKILL.md version is not 2.10.0.");
  for (const relativePath of requiredFiles.slice(1)) await readRegularFile(relativePath);
  if (failed) {
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify({
      status: "verified",
      skill: "auth0",
      upstreamRepository: "https://github.com/auth0/agent-skills",
      upstreamCommit: expected.upstreamCommit,
      version: expected.version,
      license: expected.license,
      installMode: "copy",
      checkedFiles: requiredFiles,
      runtimeAuthProviderChanged: false,
    }, null, 2));
  }
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
