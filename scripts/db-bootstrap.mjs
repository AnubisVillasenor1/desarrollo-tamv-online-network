// Safe one-command bootstrap for a genuinely empty PostgreSQL database.
// Reuses the canonical migration planner/runner; never applies base-schema.sql
// alongside 0000, because those files overlap and would create duplicate tables.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runner = path.join(root, "scripts", "db-migrate.mjs");
const timeout = 120_000;

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required. Nothing was changed.");
  process.exit(1);
}

const plan = spawnSync(process.execPath, [runner], {
  cwd: root,
  env: process.env,
  encoding: "utf8",
  timeout,
  maxBuffer: 5 * 1024 * 1024,
});

if (plan.stdout) process.stdout.write(plan.stdout);
if (plan.stderr) process.stderr.write(plan.stderr);
if (plan.error || plan.status !== 0) {
  console.error("Bootstrap stopped: the read-only migration plan did not complete. No migration was applied.");
  if (plan.error) console.error(plan.error.message);
  process.exit(plan.status && plan.status !== 0 ? plan.status : 1);
}

const digests = [...(plan.stdout ?? "").matchAll(/^Plan digest: ([a-f0-9]{64})$/gm)];
if (digests.length !== 1) {
  console.error("Bootstrap stopped: exactly one valid migration plan digest was not produced. No migration was applied.");
  process.exit(1);
}

console.log("Bootstrap guard: the migration runner will re-check that the target is an empty schema under its advisory lock.");
const apply = spawnSync(process.execPath, [
  runner,
  "--apply",
  "--bootstrap-only",
  "--plan-digest",
  digests[0][1],
], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
  timeout,
});

if (apply.error || apply.status !== 0) {
  console.error("Bootstrap did not complete successfully. Inspect the migration runner output before retrying.");
  if (apply.error) console.error(apply.error.message);
  process.exit(apply.status && apply.status !== 0 ? apply.status : 1);
}
