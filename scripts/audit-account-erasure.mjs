#!/usr/bin/env node
/**
 * Static preflight for account erasure. It does not delete data or certify legal retention.
 * Usage: pnpm audit:account-erasure [-- --json|--strict|--retention-policy-verified]
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const USER_REFERENCE = /\bREFERENCES\s+(?:(?:"?public"?|public)\s*\.\s*)?"?user"?\s*\(/giu;

export function deleteActionFrom(text) {
  const match = /\bON\s+DELETE\s+(RESTRICT|CASCADE|SET\s+NULL|NO\s+ACTION)\b/iu.exec(text);
  return match ? match[1].toUpperCase().replace(/\s+/gu, " ") : "NO ACTION";
}

export function scanSqlUserReferences(sql, source = "<sql>") {
  const findings = [];
  for (const match of sql.matchAll(USER_REFERENCE)) {
    const comma = sql.indexOf(",", match.index);
    const semicolon = sql.indexOf(";", match.index);
    const boundaries = [comma, semicolon].filter((value) => value >= 0);
    const end = boundaries.length ? Math.min(...boundaries) : match.index + 400;
    const snippet = sql.slice(match.index, end);
    const line = sql.slice(0, match.index).split("\n").length;
    findings.push({ source, line, action: deleteActionFrom(snippet), reference: match[0].trim() });
  }
  return findings;
}

export function scanDrizzleUserReferences(sourceText, source = "<schema>") {
  const findings = [];
  let table = null;
  for (const [index, line] of sourceText.split("\n").entries()) {
    const tableMatch = /^export\s+const\s+(\w+)\s*=\s*pgTable\(/u.exec(line.trim());
    if (tableMatch) table = tableMatch[1];
    if (!/references\(\(\)\s*=>\s*user\.id/u.test(line)) continue;
    const action = /onDelete:\s*["'](restrict|cascade|set null|no action)["']/iu.exec(line)?.[1]?.toUpperCase() ?? "NO ACTION";
    findings.push({ source, line: index + 1, table, action: action.replace(/\s+/gu, " "), reference: line.trim() });
  }
  return findings;
}

export function buildAccountErasureReport({ schemaFiles, migrationFiles, endpointExists, retentionPolicyVerified = false }) {
  const schemaRefs = schemaFiles.flatMap(({ path, content }) => scanDrizzleUserReferences(content, path));
  const migrationRefs = migrationFiles.flatMap(({ path, content }) => scanSqlUserReferences(content, path));
  const all = [...schemaRefs, ...migrationRefs];
  const counts = Object.fromEntries(["RESTRICT", "NO ACTION", "CASCADE", "SET NULL"].map((action) => [
    action, all.filter((item) => item.action === action).length,
  ]));
  const blockers = all.filter((item) => item.action === "RESTRICT" || item.action === "NO ACTION");
  return {
    schema: "tamv.account-erasure-preflight.v1",
    decision: blockers.length || !endpointExists || retentionPolicyVerified !== true ? "BLOCKED_PENDING_ERASURE_POLICY" : "READY_FOR_MANUAL_VALIDATION",
    endpointExists,
    retentionPolicyVerified: retentionPolicyVerified === true,
    references: { schema: schemaRefs.length, migrations: migrationRefs.length, total: all.length },
    deleteActionCounts: counts,
    blockers,
    caveats: [
      "This static report is not a complete database catalog; production foreign keys must be queried from PostgreSQL.",
      "It does not determine statutory retention, user content ownership, third-party content, billing records, or research/audit preservation obligations.",
      "Do not physically delete the user row while restrictive audit/collaboration references remain.",
      "No account data is changed by this script.",
    ],
  };
}

function main() {
  const schemaPaths = [join(ROOT, "lib/db/schema.ts")];
  const schemaDir = join(ROOT, "lib/db/schema");
  if (existsSync(schemaDir)) {
    for (const name of readdirSync(schemaDir).filter((name) => name.endsWith(".ts"))) schemaPaths.push(join(schemaDir, name));
  }
  const migrationDir = join(ROOT, "migrations");
  const migrationPaths = existsSync(migrationDir)
    ? readdirSync(migrationDir).filter((name) => /^\d{4}_[a-z0-9_-]+\.sql$/iu.test(name)).map((name) => join(migrationDir, name))
    : [];
  const retentionPolicyVerified = process.argv.includes("--retention-policy-verified");
  const report = buildAccountErasureReport({
    retentionPolicyVerified,
    schemaFiles: schemaPaths.filter(existsSync).map((path) => ({ path: path.slice(ROOT.length + 1), content: readFileSync(path, "utf8") })),
    migrationFiles: migrationPaths.map((path) => ({ path: path.slice(ROOT.length + 1), content: readFileSync(path, "utf8") })),
    endpointExists: existsSync(join(ROOT, "app/api/account/delete/route.ts")),
  });
  if (process.argv.includes("--json")) process.stdout.write(JSON.stringify(report, null, 2) + "\n");
  else {
    process.stdout.write("TAMV account-erasure preflight\n");
    process.stdout.write("Decision: " + report.decision + "\n");
    process.stdout.write("User FK references: " + JSON.stringify(report.references) + "\n");
    process.stdout.write("Delete actions: " + JSON.stringify(report.deleteActionCounts) + "\n");
    process.stdout.write("Deletion endpoint: " + (report.endpointExists ? "present" : "absent") + "\n");
    process.stdout.write("Retention policy explicitly verified: " + (report.retentionPolicyVerified ? "yes" : "no") + "\n");
    for (const item of report.blockers) process.stdout.write("[BLOCKER] " + item.source + ":" + item.line + " action=" + item.action + (item.table ? " table=" + item.table : "") + "\n");
    for (const caveat of report.caveats) process.stdout.write("NOTE: " + caveat + "\n");
  }
  if (process.argv.includes("--strict") && report.decision !== "READY_FOR_MANUAL_VALIDATION") process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
