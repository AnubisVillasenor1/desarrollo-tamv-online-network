import assert from "node:assert/strict";
import test from "node:test";
import { findCredentialMatches } from "../../scripts/check-secret-boundary.mjs";

test("detects fine-grained GitHub personal access token format", () => {
  const token = "github_pat_" + "A".repeat(24) + "_" + "b".repeat(24);
  const matches = findCredentialMatches("prefix " + token + " suffix");
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, "github-fine-grained-token");
  assert.equal(matches[0].value, token);
});

test("does not classify ordinary GitHub identifiers as fine-grained tokens", () => {
  assert.deepEqual(findCredentialMatches("github_pat_ short ghp_short"), []);
});
