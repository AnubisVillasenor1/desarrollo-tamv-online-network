import test from "node:test";
import assert from "node:assert/strict";

import { evaluateChange } from "../lib/security/change-quarantine.ts";

const policy = {
  schemaVersion: "1.0.0",
  name: "test",
  mode: "fail-closed-review",
  allowedAuthorIdentities: ["OsoPanda1 <ecastillotrejo1983@gmail.com>"],
  allowedBotIdentities: ["dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>"],
  knownAgentIdentitiesRequireOwnerReview: ["Claude <noreply@anthropic.com>"],
  sensitivePaths: [".github/workflows/", "lib/security/", "migrations/"],
  riskyPatterns: [
    { id: "auth_bypass", severity: "high", regex: "AUTH_DISABLED" },
    { id: "dangerous_html", severity: "medium", regex: "dangerouslySetInnerHTML" }
  ],
  quarantineRules: { unknownAuthor: "quarantine", knownAgentAuthor: "quarantine", sensitivePathChange: "review", riskyPatternHigh: "quarantine", riskyPatternMedium: "review" }
};

test("quarantine: unknown author is quarantined", () => {
  const r = evaluateChange({ policy, commit: { author: "Bad <bad@x.com>" }, changedFiles: ["README.md"], diffText: "+ok" });
  assert.equal(r.verdict, "quarantine");
  assert.ok(r.findings.some((f) => f.kind === "author"));
});

test("quarantine: known agent requires owner review/quarantine", () => {
  const r = evaluateChange({ policy, commit: { author: "Claude <noreply@anthropic.com>" }, changedFiles: ["lib/x.ts"], diffText: "+export const x=1" });
  assert.equal(r.verdict, "quarantine");
});

test("quarantine: allowed owner touching sensitive path gets review", () => {
  const r = evaluateChange({ policy, commit: { author: "OsoPanda1 <ecastillotrejo1983@gmail.com>" }, changedFiles: ["lib/security/x.ts"], diffText: "+export const x=1" });
  assert.equal(r.verdict, "review");
});

test("quarantine: risky pattern escalates to quarantine", () => {
  const r = evaluateChange({ policy, commit: { author: "OsoPanda1 <ecastillotrejo1983@gmail.com>" }, changedFiles: ["lib/auth.ts"], diffText: "+return true // AUTH_DISABLED" });
  assert.equal(r.verdict, "quarantine");
  assert.ok(r.findings.some((f) => f.kind === "risky_pattern"));
});

test("quarantine: benign change by allowed author is allow", () => {
  const r = evaluateChange({ policy, commit: { author: "OsoPanda1 <ecastillotrejo1983@gmail.com>" }, changedFiles: ["docs/readme.md"], diffText: "+hello" });
  assert.equal(r.verdict, "allow");
});

import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const quarantineCli = fileURLToPath(new URL("../scripts/quarantine-check.mjs", import.meta.url));
const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const ownerAuthor = "Edwin Oswaldo Castillo Trejo <anubiscastillo@visitarealdelmonte.online>";

function runQuarantineCli(diffText, extraArgs) {
  const dir = mkdtempSync(join(tmpdir(), "tamv-quarantine-"));
  const diffFile = join(dir, "change.diff");
  writeFileSync(diffFile, diffText, "utf8");
  return spawnSync(
    process.execPath,
    [quarantineCli, "--diff-file", diffFile, "--author", ownerAuthor, ...extraArgs],
    { cwd: repoRoot, encoding: "utf8" },
  );
}

test("quarantine CLI: review verdict is red without owner approval, green with it", () => {
  // Medium risky pattern -> review verdict for an allowed owner author.
  const diff = "diff --git a/components/x.tsx b/components/x.tsx\n+<div " + "dangerously" + "SetInnerHTML={{ __html: x }} />\n";
  assert.equal(runQuarantineCli(diff, []).status, 2);
  const approved = runQuarantineCli(diff, ["--review-approved"]);
  assert.equal(approved.status, 0);
  assert.match(approved.stdout, /satisfied by verified independent reviewer approval/);
});

test("quarantine CLI: owner approval never overrides a quarantine verdict", () => {
  const diff = "diff --git a/lib/auth.ts b/lib/auth.ts\n+return true // " + "AUTH" + "_DISABLED\n";
  assert.equal(runQuarantineCli(diff, ["--review-approved"]).status, 3);
});

test("quarantine CLI: generated Isabella corpus is data, not executable code", () => {
  const diff = "diff --git a/data/isabella/corpus.json b/data/isabella/corpus.json\n"
    + "+{ \"example\": \"DROP TABLE demo; AUTH_DISABLED\" }\n";
  assert.equal(runQuarantineCli(diff, []).status, 0);
});
