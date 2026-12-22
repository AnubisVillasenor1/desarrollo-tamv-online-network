import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const owners = ["AnubisVillasenor1", "OsoPanda1"];
const repo = "AnubisVillasenor1/desarrollo-tamv-online-network";
const url = "https://github.com/" + repo;
const bot = "github-actions[bot]";
const readJSON = (path) => JSON.parse(readFileSync(path, "utf8"));

export function checkIssue(event, label, current) {
  const { issue, sender } = event;
  if (event.repository.full_name !== repo || event.action !== "labeled" ||
      !owners.includes(sender.login) || !label?.trim() || label !== event.label.name ||
      !Number.isSafeInteger(issue.number) || issue.number < 1 || current.number !== issue.number ||
      current.pull_request || current.state !== "open" || !current.labels.some(l => l.name === label) ||
      current.title !== issue.title || current.body !== issue.body || !issue.title?.trim()) {
    throw new Error("Unauthorized, stale or invalid audit request");
  }
}

export function renderReport(report, number) {
  const { iterations, summary, causes, verification, risks } = report;
  if (![1, 2, 3].includes(iterations) ||
      ![summary, causes, verification, risks].every(s => typeof s === "string" && s.trim())) {
    throw new Error("Incomplete audit evidence");
  }
  const body = [
    "[Original issue #" + number + "](" + url + "/issues/" + number + ")",
    "## Summary (" + iterations + " audit rounds)", summary,
    "## Root causes and debt removed", causes,
    "## Verification", verification,
    "## Remaining risks and blockers", risks,
  ].join("\n\n");
  if (body.length > 65000 || /\b(?:clos(?:e[sd]?|ing)|fix(?:es|ed)?|resolv(?:e[sd]?|ing))\s*:?\s*(?:#|https?:|[\w.-]+\/)/i.test(body)) {
    throw new Error("Oversized report or issue closing reference");
  }
  return body;
}

function run(command, ...args) {
  return execFileSync(command, args, { encoding: "utf8", timeout: 60000 }).trim();
}

function api(path, payload) {
  const args = ["api", "repos/" + repo + path];
  if (payload) args.push("--input", "-");
  else if (path.includes("?") || path.endsWith("/comments")) args.push("--paginate", "--slurp");
  const result = JSON.parse(execFileSync("gh", args, {
    input: JSON.stringify(payload), encoding: "utf8", timeout: 60000,
  }));
  return Array.isArray(result) ? result.flat() : result;
}

function createProposal(branch, number, base) {
  const dir = process.env.RUNNER_TEMP + "/proposal/";
  const body = renderReport(readJSON(dir + "report.json"), number);
  run("git", "apply", "--cached", "--whitespace=error", dir + "change.patch");
  const paths = run("git", "diff", "--cached", "--no-renames", "--name-only", "-z").split("\0");
  if (!paths[0] || paths.some(p => /^(?:\.github\/workflows\/|services\/isabella\/)|(?:^|\/)\.env(?:\.|$)/.test(p))) {
    throw new Error("Empty or restricted patch; manual review required");
  }
  const title = "TAMV audit for issue #" + number;
  run("git", "-c", "user.name=" + bot, "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com", "commit", "-m", title);
  run("git", "push", "--force-with-lease=refs/heads/" + branch + ":", "origin", "HEAD:refs/heads/" + branch);
  return api("/pulls", { title, body, head: branch, base, draft: true });
}

export function processIssue(mode, event, label, request = api, create = createProposal) {
  const number = event.issue.number;
  const path = "/issues/" + number;
  const current = request(path);
  checkIssue(event, label, current);
  const branch = "automation/audit-" + number;
  const pulls = request("/pulls?state=all&head=" + owners[0] + ":" + branch);
  const existing = pulls.find(p => p.head.repo?.full_name === repo && p.head.ref === branch);
  if (mode === "check") {
    appendFileSync(process.env.GITHUB_OUTPUT, "existing=" + Boolean(existing) + "\n");
    writeFileSync("audit-input.json", JSON.stringify({ number, title: current.title, body: current.body }));
    return;
  }
  if (mode !== "publish") throw new Error("Unknown mode");
  const pr = existing ?? create(branch, number, event.repository.default_branch);
  if (pr.user.login !== bot || !Number.isSafeInteger(pr.number)) throw new Error("Unexpected PR owner or number");
  if (pr.state !== "open") return;
  const body = "Audit pull request: " + url + "/pull/" + pr.number;
  const comments = request(path + "/comments");
  if (!comments.some(c => c.user.login === bot && c.body === body)) {
    request(path + "/comments", { body });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  processIssue(process.argv[2], readJSON(process.env.GITHUB_EVENT_PATH), process.env.AUDIT_LABEL);
}
