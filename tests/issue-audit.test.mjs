import test from "node:test";
import assert from "node:assert/strict";
import { checkIssue, processIssue, renderReport } from "../scripts/issue-audit.mjs";

const repo = "AnubisVillasenor1/desarrollo-tamv-online-network";
const issue = { number: 15, title: "Regression", body: null, state: "open", labels: [{ name: "audit" }] };
const event = {
  action: "labeled", issue, label: issue.labels[0], sender: { login: "OsoPanda1" },
  repository: { full_name: repo, default_branch: "main" },
};

test("requires authorized operator, configured label and unchanged open issue", () => {
  for (const label of ["", undefined, "other", "Audit"]) {
    assert.throws(() => checkIssue(event, label, issue), /Unauthorized/);
  }
  assert.throws(() => checkIssue({ ...event, sender: { login: "guest" } }, "audit", issue));
  for (const change of [{ state: "closed" }, { labels: [] }, { body: "changed" }, { pull_request: {} }]) {
    assert.throws(() => checkIssue(event, "audit", { ...issue, ...change }));
  }
});

test("rejects missing evidence, excess rounds and closing references", () => {
  const report = { iterations: 2, summary: "Summary", causes: "Cause", verification: "node --test: exit 0", risks: "None known" };
  assert.match(renderReport(report, 15), /Original issue #15/);
  for (const change of [{ iterations: 4 }, { verification: "" }, { summary: "Fixes #15" }]) {
    assert.throws(() => renderReport({ ...report, ...change }, 15));
  }
});

test("comment failure followed by retries creates only one PR and one link", () => {
  const pulls = [], comments = [];
  const user = { login: "github-actions[bot]" };
  function request(path, payload) {
    if (path === "/issues/15") return issue;
    if (path.startsWith("/pulls?")) return pulls;
    assert.equal(path, "/issues/15/comments");
    if (!payload) return comments;
    comments.push({ user, ...payload });
  }
  function create(ref, number, base) {
    assert.deepEqual([ref, number, base], ["automation/audit-15", 15, "main"]);
    pulls.push({ user, head: { ref, repo: event.repository }, number: 22, state: "open" });
    return pulls[0];
  }
  assert.throws(() => processIssue("publish", event, "audit", (path, payload) => {
    if (payload) throw new Error("timeout");
    return request(path);
  }, create), /timeout/);
  processIssue("publish", event, "audit", request, create);
  processIssue("publish", event, "audit", request, create);
  assert.equal(pulls.length, 1);
  assert.deepEqual(comments, [{ user, body: "Audit pull request: https://github.com/" + repo + "/pull/22" }]);
});
