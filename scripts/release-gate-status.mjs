#!/usr/bin/env node
/**
 * Snapshot validator and reporter for production-critical release gates.
 *
 * This record is a dated observation about one commit, not a live Vercel or
 * GitHub API client. "not_run" and "blocked" are never counted as passed.
 *
 * Usage:
 *   node scripts/release-gate-status.mjs
 *   node scripts/release-gate-status.mjs --json
 *   node scripts/release-gate-status.mjs --check
 *   node scripts/release-gate-status.mjs --require-ready
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const SNAPSHOT_PATH = "docs/production/release-gate-status-2026-12-15.json";
const VALID_STATES = new Set(["passed", "failed", "not_run", "blocked", "unknown"]);
const SHA40 = /^[0-9a-f]{40}$/u;

export function validateGateSnapshot(snapshot) {
  const problems = [];
  if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return ["Snapshot must be a JSON object."];
  }
  if (snapshot.schemaVersion !== "tamv-release-gate-status/v1") {
    problems.push("schemaVersion must be tamv-release-gate-status/v1.");
  }
  if (typeof snapshot.observedAt !== "string" || Number.isNaN(Date.parse(snapshot.observedAt))) {
    problems.push("observedAt must be a valid date string.");
  }
  if (typeof snapshot.branch !== "string" || !snapshot.branch.trim()) problems.push("branch is required.");
  if (!SHA40.test(String(snapshot.assessedCommit ?? ""))) problems.push("assessedCommit must be a full 40-character SHA.");
  if (typeof snapshot.assessmentScope !== "string" || !snapshot.assessmentScope.trim()) problems.push("assessmentScope is required.");
  const validateChecks = (checks, label, requireNonEmpty) => {
    if (!Array.isArray(checks) || (requireNonEmpty && checks.length === 0)) {
      problems.push(`${label} must be a non-empty array.`);
      return;
    }
    const ids = new Set();
    for (const [index, check] of checks.entries()) {
      const prefix = `${label}[${index}]`;
      if (!check || typeof check !== "object" || Array.isArray(check)) {
        problems.push(`${prefix} must be an object.`);
        continue;
      }
      if (typeof check.id !== "string" || !check.id.trim()) problems.push(`${prefix}.id is required.`);
      else if (ids.has(check.id)) problems.push(`${label} contains duplicate id ${check.id}.`);
      else ids.add(check.id);
      if (typeof check.label !== "string" || !check.label.trim()) problems.push(`${prefix}.label is required.`);
      if (!VALID_STATES.has(check.state)) problems.push(`${prefix}.state is invalid.`);
      if (typeof check.evidence !== "string" || !check.evidence.trim()) problems.push(`${prefix}.evidence is required.`);
      if (check.sourceUrl !== undefined) {
        try {
          const url = new URL(check.sourceUrl);
          if (url.protocol !== "https:") problems.push(`${prefix}.sourceUrl must use HTTPS.`);
        } catch {
          problems.push(`${prefix}.sourceUrl must be a valid URL.`);
        }
      }
    }
  };
  validateChecks(snapshot.criticalGates, "criticalGates", true);
  if (snapshot.supplementalChecks !== undefined) validateChecks(snapshot.supplementalChecks, "supplementalChecks", false);
  return problems;
}

export function summarizeGateSnapshot(snapshot) {
  const problems = validateGateSnapshot(snapshot);
  if (problems.length) throw new Error(`Invalid release gate snapshot: ${problems.join(" ")}`);
  const total = snapshot.criticalGates.length;
  const passed = snapshot.criticalGates.filter((gate) => gate.state === "passed").length;
  const failed = snapshot.criticalGates.filter((gate) => gate.state === "failed").length;
  const blocked = snapshot.criticalGates.filter((gate) => gate.state === "blocked").length;
  const notRun = snapshot.criticalGates.filter((gate) => gate.state === "not_run").length;
  const unknown = snapshot.criticalGates.filter((gate) => gate.state === "unknown").length;
  return {
    total,
    passed,
    failed,
    blocked,
    notRun,
    unknown,
    percent: Math.round((passed / total) * 100),
    ready: passed === total,
  };
}

export function readGateSnapshot(root = ROOT) {
  const path = join(root, SNAPSHOT_PATH);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read release gate snapshot: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function main() {
  const args = new Set(process.argv.slice(2));
  const snapshot = readGateSnapshot();
  if (!snapshot) {
    process.stderr.write(`Missing ${SNAPSHOT_PATH}.\\n`);
    process.exitCode = 1;
    return;
  }
  const problems = validateGateSnapshot(snapshot);
  if (problems.length) {
    process.stderr.write(`Invalid release-gate snapshot:\\n${problems.map((problem) => `- ${problem}`).join("\\n")}\\n`);
    process.exitCode = 1;
    return;
  }
  const summary = summarizeGateSnapshot(snapshot);
  if (args.has("--json")) {
    process.stdout.write(`${JSON.stringify({ snapshot, summary }, null, 2)}\\n`);
  } else if (args.has("--check")) {
    process.stdout.write(`Valid snapshot for ${snapshot.branch}@${snapshot.assessedCommit.slice(0, 7)}: ${summary.passed}/${summary.total} release-critical gates passed (${summary.percent}%).\\n`);
  } else {
    process.stdout.write("TAMV release-gate status (dated evidence snapshot)\\n");
    process.stdout.write(`Observed: ${snapshot.observedAt}; assessed commit: ${snapshot.assessedCommit}; branch: ${snapshot.branch}\\n`);
    process.stdout.write(`Critical gates: ${summary.passed}/${summary.total} passed (${summary.percent}%) — ${summary.ready ? "READY" : "BLOCKED"}\\n\\n`);
    for (const gate of snapshot.criticalGates) process.stdout.write(`[${gate.state.toUpperCase()}] ${gate.label}: ${gate.evidence}\\n`);
    process.stdout.write("\\nThe snapshot does not assert that later commits have passed these gates.\\n");
  }
  if (args.has("--require-ready") && !summary.ready) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
