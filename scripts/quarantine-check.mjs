#!/usr/bin/env node
/**
 * Quarantine guard (fail-closed review).
 * Evaluates commit author + changed files + diff against data/security/quarantine-policy.json.
 *
 * Usage:
 *   node scripts/quarantine-check.mjs --range HEAD~1..HEAD
 *   node scripts/quarantine-check.mjs --base origin/main --head HEAD
 *   node scripts/quarantine-check.mjs --diff-file changes.diff --author "Name <email>"
 *
 * Exit codes: 0 allow, 2 review, 3 quarantine, 1 usage/config error.
 * --owner-approved records that a repository owner reviewed the change
 * (the workflow verifies an APPROVED review by an owner account via the
 * GitHub API before passing it). It satisfies a `review` verdict only;
 * a `quarantine` verdict still exits 3. Without it, review stays red:
 * before this flag existed, no legitimate sensitive-path change could
 * ever turn this guard green, because review had no satisfaction path.
 * No secrets are printed.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const policyPath = path.join(root, "data", "security", "quarantine-policy.json");
const policy = JSON.parse(fs.readFileSync(policyPath, "utf8"));

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : null;
}
function has(name) { return process.argv.includes(name); }

function git(args) {
  // Diffs de archivos de evidencia (JSONL de archivo) superan el maxBuffer por defecto de 1 MB.
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
}

function normalizeIdentity(v) { return (v ?? "").trim(); }
const VERDICT_RANK = { allow: 0, review: 1, quarantine: 2 };
function maxVerdict(a, b) { return VERDICT_RANK[b] > VERDICT_RANK[a] ? b : a; }

function evaluate({ author, changedFiles, diffText, subject, sha }) {
  const findings = [];
  if (author) {
    const allowed = new Set([...policy.allowedAuthorIdentities, ...policy.allowedBotIdentities].map(normalizeIdentity));
    const agent = new Set(policy.knownAgentIdentitiesRequireOwnerReview.map(normalizeIdentity));
    if (agent.has(author)) findings.push({ verdict: policy.quarantineRules.knownAgentAuthor, severity: "medium", kind: "author", message: "Autor de agente/IA conocido: requiere revisión explícita del dueño.", evidence: author });
    else if (!allowed.has(author)) findings.push({ verdict: policy.quarantineRules.unknownAuthor, severity: "high", kind: "author", message: "Autor no reconocido: cuarentena obligatoria.", evidence: author });
  }
  for (const file of changedFiles) {
    const hit = policy.sensitivePaths.find((p) => file === p || file.startsWith(p) || file.includes(p));
    if (hit) findings.push({ verdict: policy.quarantineRules.sensitivePathChange, severity: "medium", kind: "sensitive_path", message: "Cambio toca ruta sensible; requiere revisión.", evidence: file });
  }
  // Scan executable/config diffs only. Generated retrieval JSON is corpus data, not code;
  // test files intentionally include adversarial fixtures. The secret-boundary gate scans all tracked text.
  const diffChunks = diffText.split("\\ndiff --git ").map((chunk, index) => index === 0 ? chunk : "diff --git " + chunk);
  const codeDiff = diffChunks.filter((chunk) => {
    const pathMatch = chunk.match(/^diff --git a\\/(.+?) b\\//m);
    if (!pathMatch) return false;
    const file = pathMatch[1].replaceAll("\\\\", "/");
    if (file === "data/isabella/corpus.json") return false;
    if (/(?:^|\\/)(?:tests?|__tests__)\\//iu.test(file) || /\\.(?:test|spec)\\.[^.]+$/iu.test(file)) return false;
    if (/\\.(?:md|mdx|txt)$/iu.test(file) || file.startsWith("docs/")) return false;
    return /\\.(?:[cm]?[jt]sx?|py|c|h|cc|cpp|sql|sh|ps1|ya?ml|jsonc?|toml)$/iu.test(file)
      || file.startsWith(".github/workflows/")
      || file.startsWith(".depot/workflows/");
  }).join("\\n");
  for (const rule of policy.riskyPatterns) {
    const re = new RegExp(rule.regex, "m");
    const m = re.exec(codeDiff);
    if (m) findings.push({ verdict: rule.severity === "high" ? policy.quarantineRules.riskyPatternHigh : policy.quarantineRules.riskyPatternMedium, severity: rule.severity, kind: "risky_pattern", message: `Patrón riesgoso detectado: ${rule.id}`, evidence: m[0].slice(0, 160) });
  }
  let verdict = "allow";
  for (const f of findings) verdict = maxVerdict(verdict, f.verdict);
  return { verdict, findings, sha, subject, author };
}

function print(result) {
  const head = result.sha ? `${String(result.sha).slice(0, 12)} ${result.subject ?? ""}`.trim() : "change";
  console.log(`[quarantine] verdict=${result.verdict} change=${head}`);
  if (result.author) console.log(` author=${result.author}`);
  if (result.findings.length === 0) console.log(" - no findings");
  for (const f of result.findings) console.log(` - [${f.verdict}/${f.severity}] ${f.kind}: ${f.message}${f.evidence ? " :: " + f.evidence : ""}`);
}

function collectRange(range) {
  const commits = git(["log", "--format=%H%x00%an <%ae>%x00%s", "--reverse", range]).trim().split("\n").filter(Boolean);
  return commits.map((line) => {
    const [sha, author, subject] = line.split("\x00");
    const diffText = git(["show", "--unified=0", "--format=", sha]);
    const changedFiles = git(["show", "--name-only", "--format=", sha]).trim().split("\n").filter(Boolean);
    return { sha, author, subject, diffText, changedFiles };
  });
}

function main() {
  if (has("--help")) {
    console.log("Usage: node scripts/quarantine-check.mjs --range HEAD~1..HEAD | --base origin/main --head HEAD | --diff-file file --author 'Name <email>' [--review-approved]");
    process.exit(0);
  }
  let items = [];
  const range = arg("--range");
  const base = arg("--base");
  const head = arg("--head") || "HEAD";
  const diffFile = arg("--diff-file");
  if (range) {
    items = collectRange(range);
  } else if (base) {
    items = collectRange(`${base}..${head}`);
  } else if (diffFile) {
    const diffText = fs.readFileSync(path.resolve(root, diffFile), "utf8");
    const author = arg("--author") || "";
    const changedFiles = []; // diff-file mode: path-level rules may be limited
    items = [{ sha: "diff-file", author, subject: diffFile, diffText, changedFiles }];
  } else {
    console.error("Missing --range, --base, or --diff-file");
    process.exit(1);
  }

  let worst = "allow";
  for (const item of items) {
    const r = evaluate(item);
    print(r);
    worst = maxVerdict(worst, r.verdict);
  }
  if (worst === "quarantine") process.exit(3);
  if (worst === "review") {
    if (has("--review-approved") || has("--owner-approved")) {
      console.log("[quarantine] verdict=review satisfied by verified independent reviewer approval; findings above remain on record.");
      process.exit(0);
    }
    console.log("[quarantine] verdict=review requires an APPROVED review by an independent repository collaborator on the exact current PR head; re-run this check after that approval.");
    process.exit(2);
  }
  process.exit(0);
}

main();
