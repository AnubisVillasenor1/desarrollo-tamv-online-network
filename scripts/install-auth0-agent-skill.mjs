import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { lstat, readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";

const root = resolve(process.cwd(), ".agents/skills/auth0");
const upstreamCommit = "adac23a644848d902d3d40e38a9ed0e6ac0beb8d";
const version = "2.10.0";
const license = "Apache-2.0";
const cliVersion = "1.11.0";
const files = [
  "SKILL.md",
  "agents/openai.yaml",
  "references/framework-nextjs/index.md",
  "references/tooling-vercel/index.md",
  "references/pattern-security/index.md",
  "references/pattern-token-handling/index.md",
  "references/pattern-common-errors/index.md",
  "references/tooling-cli/index.md",
];

const command = process.platform === "win32" ? "npx.cmd" : "npx";
const args = [
  "--yes",
  `skills@${cliVersion}`,
  "add",
  `auth0/agent-skills@${upstreamCommit}`,
  "--skill", "auth0",
  "--agent", "codex",
  "--full-depth",
  "--copy",
  "--yes",
  "--no-telemetry",
  "--audit",
  "--no-lockfile",
];

console.log("[auth0-skill-install] Installing pinned upstream skill.");
const result = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
if (result.error) throw result.error;
if (result.status !== 0) {
  console.error(`[auth0-skill-install] Installer exited with status ${result.status ?? "unknown"}.`);
  process.exit(result.status ?? 1);
}

const rootStat = await lstat(root);
if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) {
  throw new Error("Installer did not create a copied .agents/skills/auth0 directory.");
}
const hashes = {};
for (const relative of files) {
  const path = resolve(root, relative);
  if (path !== root && !path.startsWith(root + sep)) throw new Error("Invalid skill file path: " + relative);
  const stat = await lstat(path);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size === 0) {
    throw new Error("Missing or invalid installed skill file: " + relative);
  }
  const content = await readFile(path);
  hashes[relative] = createHash("sha256").update(content).digest("hex");
}
const skill = await readFile(resolve(root, "SKILL.md"), "utf8");
if (!skill.startsWith("---\nname: auth0\n")) throw new Error("Installed SKILL.md has unexpected frontmatter.");
if (!skill.includes("license: Apache-2.0")) throw new Error("Installed skill license does not match the expected license.");
if (!skill.includes(version)) throw new Error("Installed skill version does not match the expected version.");

const manifest = {
  schemaVersion: 1,
  source: "https://github.com/auth0/agent-skills",
  upstreamCommit,
  skill: "auth0",
  version,
  license,
  cliVersion,
  installMode: "copy",
  files: hashes,
};
await mkdir(root, { recursive: false });
await writeFile(resolve(root, ".tamv-provenance.json"), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
console.log("[auth0-skill-install] Pinned source installed; file hashes recorded. Run pnpm skills:auth0:verify.");
