import { createHash } from "node:crypto";
import { spawnSync, execFileSync } from "node:child_process";
import { lstat, open, readFile, writeFile, mkdtemp, rm } from "node:fs/promises";
import { resolve, sep, join } from "node:path";
import { tmpdir } from "node:os";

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
const upstreamCheckout = await mkdtemp(join(tmpdir(), "tamv-auth0-upstream-"));
const hashes = {};
try {
  execFileSync("git", ["clone", "--filter=blob:none", "--no-checkout", "--depth=1", "--no-tags", "https://github.com/auth0/agent-skills.git", upstreamCheckout], { stdio: "inherit" });
  execFileSync("git", ["-C", upstreamCheckout, "fetch", "--depth=1", "origin", upstreamCommit], { stdio: "inherit" });
  execFileSync("git", ["-C", upstreamCheckout, "checkout", "--detach", "FETCH_HEAD"], { stdio: "inherit" });
  const upstreamRoot = resolve(upstreamCheckout, "plugins/auth0/skills/auth0");
  for (const relative of files) {
    const path = resolve(root, relative);
    if (path !== root && !path.startsWith(root + sep)) throw new Error("Invalid skill file path: " + relative);
    const lst = await lstat(path);
    if (!lst.isFile() || lst.isSymbolicLink() || lst.size === 0) {
      throw new Error("Missing or invalid installed skill file: " + relative);
    }
    const fh = await open(path, "r");
    let installedBytes;
    try {
      const st = await fh.stat();
      if (!st.isFile() || st.size === 0) throw new Error("Missing or invalid installed skill file: " + relative);
      installedBytes = await fh.readFile();
    } finally {
      await fh.close();
    }
    const upstreamBytes = await readFile(resolve(upstreamRoot, relative));
    const installedHash = createHash("sha256").update(installedBytes).digest("hex");
    const upstreamHash = createHash("sha256").update(upstreamBytes).digest("hex");
    if (installedHash !== upstreamHash) {
      throw new Error("Installed file differs from pinned upstream content: " + relative);
    }
    hashes[relative] = installedHash;
  }
} finally {
  await rm(upstreamCheckout, { recursive: true, force: true });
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
  verifiedAgainstUpstream: true,
  files: hashes,
};
await writeFile(resolve(root, ".tamv-provenance.json"), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
console.log("[auth0-skill-install] Pinned source installed; file hashes recorded. Run pnpm skills:auth0:verify.");
