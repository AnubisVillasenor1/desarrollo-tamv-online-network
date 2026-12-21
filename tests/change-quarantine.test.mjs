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
