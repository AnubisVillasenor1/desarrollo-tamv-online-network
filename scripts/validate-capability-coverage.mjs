#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export const COVERAGE_PATH = "config/coverage/tamv-capability-coverage.v1.json";
const MATURITY = new Set(["specified", "implemented", "tested", "integrated", "production"]);
const PRIORITIES = new Set(["P0", "P1", "P2", "P3"]);

export function validateCoverageRegistry(raw) {
  let registry;
  try { registry = typeof raw === "string" ? JSON.parse(raw) : raw; }
  catch { throw new Error("Coverage registry is not valid JSON"); }
  if (!registry || registry.schemaVersion !== "tamv.capability-coverage.v1") {
    throw new Error("Unsupported capability coverage schemaVersion");
  }
  if (!Array.isArray(registry.capabilities) || registry.capabilities.length === 0) {
    throw new Error("Coverage registry must contain capabilities");
  }
  const ids = new Set();
  for (const [index, item] of registry.capabilities.entries()) {
    const at = `capabilities[${index}]`;
    for (const field of ["id", "domain", "title", "priority", "status", "acceptance", "testsRequired", "owner"]) {
      if (!(field in item)) throw new Error(`${at} missing required field: ${field}`);
    }
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(item.id)) throw new Error(`${at} has invalid id`);
    if (ids.has(item.id)) throw new Error(`Duplicate capability id: ${item.id}`);
    ids.add(item.id);
    if (!PRIORITIES.has(item.priority)) throw new Error(`${item.id} has invalid priority`);
    if (!MATURITY.has(item.status) && item.status !== "needs_verification") {
      throw new Error(`${item.id} has invalid status`);
    }
    if (!Array.isArray(item.acceptance) || item.acceptance.length === 0 || item.acceptance.some(x => typeof x !== "string" || !x.trim())) {
      throw new Error(`${item.id} requires non-empty acceptance criteria`);
    }
    if (!Array.isArray(item.testsRequired) || item.testsRequired.length === 0) {
      throw new Error(`${item.id} requires at least one test category`);
    }
    if (item.status === "production" && (!Array.isArray(item.productionEvidence) || item.productionEvidence.length === 0)) {
      throw new Error(`${item.id} cannot claim production without productionEvidence`);
    }
    if (item.status === "tested" && (!Array.isArray(item.testEvidence) || item.testEvidence.length === 0)) {
      throw new Error(`${item.id} cannot claim tested without testEvidence`);
    }
  }
  return { status: "valid", capabilityCount: registry.capabilities.length, priorities: Object.fromEntries([...PRIORITIES].map(p => [p, registry.capabilities.filter(c => c.priority === p).length])), unverifiedCount: registry.capabilities.filter(c => c.status === "needs_verification").length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const path = `${root}/${COVERAGE_PATH}`;
  const result = validateCoverageRegistry(readFileSync(path, "utf8"));
  process.stdout.write(`Capability coverage valid: ${result.capabilityCount} capabilities; ${result.unverifiedCount} require verification.\\n`);
}
