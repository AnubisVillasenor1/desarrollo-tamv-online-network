#!/usr/bin/env node
/**
 * Deterministic production-closure gate registry.
 *
 * Default: print the exact ordered release checks without executing them.
 * --check-ci: fail if a registered gate is missing from package.json or CI.
 * --execute: run every registered gate sequentially and collect all outcomes.
 *
 * This script does not deploy, migrate databases, modify secrets, or claim that
 * remote infrastructure is healthy. Live provider checks remain separate gates.
 */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

export const CLOSURE_GATES = Object.freeze([
  { script: "env:check", args: [] },
  { script: "security:secrets", args: [] },
  { script: "audit:gaps", args: ["--strict"] },
  { script: "audit:functional", args: [] },
  { script: "audit:account-erasure", args: [] },
  { script: "research:catalog:check", args: [] },
  { script: "release:gates", args: [] },
  { script: "readiness:scorecard:check", args: [] },
  { script: "typecheck", args: [] },
  { script: "test", args: [] },
  { script: "build", args: [] },
]);

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function buildClosurePlan(root = ROOT) {
  const packageJson = readJson(join(root, "package.json"));
  return CLOSURE_GATES.map(({ script, args }, index) => ({
    order: index + 1,
    script,
    args: [...args],
    command: ["pnpm", script, ...args].join(" "),
    configured: typeof packageJson.scripts?.[script] === "string",
  }));
}

export function validateClosureConfiguration(root = ROOT) {
  const packageJson = readJson(join(root, "package.json"));
  const workflow = readFileSync(join(root, ".github", "workflows", "ci.yml"), "utf8");
  const missingPackageScripts = [];
  const missingCiCommands = [];

  for (const gate of CLOSURE_GATES) {
    if (typeof packageJson.scripts?.[gate.script] !== "string") {
      missingPackageScripts.push(gate.script);
    }
    const expected = ["pnpm", gate.script, ...gate.args].join(" ");
    if (!workflow.includes(expected)) missingCiCommands.push(expected);
  }

  return {
    valid: missingPackageScripts.length === 0 && missingCiCommands.length === 0,
    missingPackageScripts,
    missingCiCommands,
    gateCount: CLOSURE_GATES.length,
  };
}

function printPlan(plan) {
  process.stdout.write("TAMV production closure plan (ordered; no commands executed)\n");
  for (const gate of plan) {
    process.stdout.write(
      `${String(gate.order).padStart(2, "0")}. ${gate.command}${gate.configured ? "" : " [MISSING SCRIPT]"}\n`,
    );
  }
  process.stdout.write("\nExecution requires: node scripts/production-closure.mjs --execute\n");
}

function executePlan(plan) {
  const results = [];
  for (const gate of plan) {
    process.stdout.write(`\n[closure ${gate.order}/${plan.length}] ${gate.command}\n`);
    const result = spawnSync("pnpm", [gate.script, ...gate.args], {
      cwd: ROOT,
      stdio: "inherit",
      shell: process.platform === "win32",
      env: process.env,
    });
    const passed = !result.error && result.status === 0;
    results.push({
      order: gate.order,
      script: gate.script,
      command: gate.command,
      passed,
      exitCode: result.status ?? null,
      error: result.error?.message ?? null,
    });
  }

  const failed = results.filter((result) => !result.passed);
  process.stdout.write(
    `\nProduction closure: ${results.length - failed.length}/${results.length} gates passed; ${failed.length} failed.\n`,
  );
  for (const result of failed) process.stdout.write(`- FAILED: ${result.command} (${result.error ?? result.exitCode})\n`);
  return failed.length === 0 ? 0 : 1;
}

function main() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--check-ci")) {
    const validation = validateClosureConfiguration();
    process.stdout.write(JSON.stringify(validation, null, 2) + "\n");
    if (!validation.valid) process.exitCode = 1;
    return;
  }

  const plan = buildClosurePlan();
  if (args.has("--execute")) {
    if (plan.some((gate) => !gate.configured)) {
      process.stderr.write("Cannot execute closure: one or more package scripts are missing. Run --check-ci.\n");
      process.exitCode = 1;
      return;
    }
    process.exitCode = executePlan(plan);
    return;
  }

  printPlan(plan);
  if (args.has("--strict") && plan.some((gate) => !gate.configured)) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
