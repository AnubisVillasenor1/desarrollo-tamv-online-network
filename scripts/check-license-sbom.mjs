#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const OPERATORS = new Set(["AND", "OR", "WITH"]);

function asString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function spdxLicenseValues(bom) {
  const rootRefs = new Set(Array.isArray(bom.documentDescribes) ? bom.documentDescribes : []);
  const packages = Array.isArray(bom.packages) ? bom.packages : [];
  const rows = [];
  for (const item of packages) {
    if (!item || typeof item !== "object") continue;
    if (rootRefs.has(item.SPDXID)) continue;
    const name = asString(item.name) || "(unnamed SPDX package)";
    const version = asString(item.versionInfo) || "unknown";
    const candidates = [item.licenseConcluded, item.licenseDeclared, ...(Array.isArray(item.licenseInfoInFiles) ? item.licenseInfoInFiles : [])]
      .map(asString)
      .filter((value) => value && !["NOASSERTION", "NONE"].includes(value.toUpperCase()));
    rows.push({ name, version, licenses: candidates, source: "SPDX" });
  }
  return { rows, rootPackagesExcluded: rootRefs.size };
}

function cyclonedxLicenseValues(bom) {
  const root = bom.metadata?.component;
  const rootKey = root ? `${asString(root.name)}@${asString(root.version) || "unknown"}` : null;
  const components = Array.isArray(bom.components) ? bom.components : [];
  const rows = [];
  for (const item of components) {
    if (!item || typeof item !== "object") continue;
    const name = asString(item.name) || "(unnamed CycloneDX component)";
    const version = asString(item.version) || "unknown";
    if (rootKey && `${name}@${version}` === rootKey) continue;
    const licenses = [];
    for (const entry of Array.isArray(item.licenses) ? item.licenses : []) {
      if (typeof entry?.expression === "string") licenses.push(entry.expression.trim());
      else if (typeof entry?.license?.id === "string") licenses.push(entry.license.id.trim());
      else if (typeof entry?.license?.name === "string") licenses.push(entry.license.name.trim());
    }
    rows.push({ name, version, licenses: licenses.filter(Boolean), source: "CycloneDX" });
  }
  return { rows, rootPackagesExcluded: root ? 1 : 0 };
}

export function classifyLicenseValues(values, policy) {
  const allow = new Set(policy.allow ?? []);
  const review = new Set(policy.review ?? []);
  const deny = new Set(policy.deny ?? []);
  const reviewPrefixes = policy.reviewPrefixes ?? ["LicenseRef-", "DocumentRef-"];
  const allowExceptions = new Set(policy.allowExceptions ?? []);
  if (!Array.isArray(values) || values.length === 0) {
    return { status: "review", normalized: ["NOASSERTION"], reason: "LICENSE_METADATA_MISSING" };
  }

  const normalized = [...new Set(values.map(asString).filter(Boolean))];
  if (!normalized.length) {
    return { status: "review", normalized: ["NOASSERTION"], reason: "LICENSE_METADATA_MISSING" };
  }

  let status = "allowed";
  let reason = "LICENSES_ALLOWED";
  for (const expression of normalized) {
    if (!expression || ["NOASSERTION", "NONE", "UNLICENSED"].includes(expression.toUpperCase())) {
      status = status === "denied" ? status : "review";
      reason = "LICENSE_METADATA_UNRESOLVED";
      continue;
    }
    if (/\bWITH\b/u.test(expression)) {
      const parts = expression.split(/\bWITH\b/u).map((part) => part.trim());
      const exception = parts[1];
      if (!exception || !allowExceptions.has(exception)) {
        status = status === "denied" ? status : "review";
        reason = "SPDX_EXCEPTION_REQUIRES_REVIEW";
        continue;
      }
    }
    const baseExpression = expression.split(/\\bWITH\\b/u)[0];
    const tokens = baseExpression.match(/[A-Za-z0-9][A-Za-z0-9.+-]*/gu) ?? [];
    const ids = tokens.filter((token) => !OPERATORS.has(token.toUpperCase()));
    if (!ids.length) {
      status = status === "denied" ? status : "review";
      reason = "SPDX_EXPRESSION_UNPARSED";
      continue;
    }
    for (const id of ids) {
      if (deny.has(id)) {
        status = "denied";
        reason = "LICENSE_EXPLICITLY_DENIED_BY_PROJECT_POLICY";
      } else if (review.has(id) || reviewPrefixes.some((prefix) => id.startsWith(prefix)) || !allow.has(id)) {
        if (status !== "denied") status = "review";
        if (reason === "LICENSES_ALLOWED") reason = "LICENSE_REQUIRES_HUMAN_REVIEW";
      }
    }
  }
  return { status, normalized, reason };
}

export function evaluateSboms(spdxBom, cyclonedxBom, policy) {
  const spdx = spdxLicenseValues(spdxBom);
  const cyclonedx = cyclonedxLicenseValues(cyclonedxBom);
  const merged = new Map();
  for (const row of [...spdx.rows, ...cyclonedx.rows]) {
    const key = `${row.name}@${row.version}`;
    const current = merged.get(key) ?? { name: row.name, version: row.version, licenses: [], sources: [] };
    current.licenses.push(...row.licenses);
    current.sources.push(row.source);
    merged.set(key, current);
  }

  const packages = [...merged.values()].map((item) => {
    const classification = classifyLicenseValues(item.licenses, policy);
    return {
      name: item.name,
      version: item.version,
      licenses: classification.normalized,
      status: classification.status,
      reason: classification.reason,
      sources: [...new Set(item.sources)].sort(),
    };
  }).sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version));

  const counts = {
    total: packages.length,
    allowed: packages.filter((item) => item.status === "allowed").length,
    review: packages.filter((item) => item.status === "review").length,
    denied: packages.filter((item) => item.status === "denied").length,
  };
  const decision = counts.denied ? "BLOCKED" : (counts.review || counts.total === 0) ? "REVIEW_REQUIRED" : "PASS";
  return {
    schema: "tamv.license-sbom-audit.v1",
    decision,
    generatedAt: new Date().toISOString(),
    policyVersion: asString(policy.version) || "unversioned",
    summary: {
      ...counts,
      rootPackagesExcluded: Math.max(spdx.rootPackagesExcluded, cyclonedx.rootPackagesExcluded),
      inventoryEmpty: counts.total === 0,
    },
    packages,
    limitations: [
      "SBOM metadata can be missing, incorrect or inconsistent with the actual distributed artifact.",
      "This policy check is not legal advice or a complete copyleft compatibility analysis.",
      "Unknown and custom licenses require documented human review; they are not silently treated as permissive.",
    ],
  };
}

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--strict") args.strict = true;
    else if (["--spdx", "--cyclonedx", "--policy", "--json"].includes(arg)) {
      if (!argv[i + 1]) throw new Error(`MISSING_VALUE_FOR_${arg}`);
      args[arg.slice(2)] = argv[++i];
    } else {
      throw new Error(`UNKNOWN_ARGUMENT:${arg}`);
    }
  }
  if (!args.spdx || !args.cyclonedx || !args.policy) {
    throw new Error("USAGE: check-license-sbom.mjs --spdx FILE --cyclonedx FILE --policy FILE [--json FILE] [--strict]");
  }
  const [spdxText, cyclonedxText, policyText] = await Promise.all([
    readFile(args.spdx, "utf8"), readFile(args.cyclonedx, "utf8"), readFile(args.policy, "utf8"),
  ]);
  const report = evaluateSboms(JSON.parse(spdxText), JSON.parse(cyclonedxText), JSON.parse(policyText));
  const encoded = JSON.stringify(report, null, 2) + "\n";
  if (args.json) await writeFile(args.json, encoded, { encoding: "utf8", mode: 0o600 });
  process.stdout.write(JSON.stringify({ decision: report.decision, summary: report.summary }) + "\n");
  if (report.summary.denied > 0 || (args.strict && report.summary.review > 0)) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`LICENSE_SBOM_AUDIT_FAILED:${error instanceof Error ? error.message : "UNKNOWN"}\n`);
    process.exitCode = 2;
  });
}
