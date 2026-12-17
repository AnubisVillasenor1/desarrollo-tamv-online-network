#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const PATTERNS = [
  // Require an actual base64 body; bare markers appear in documentation and are not credentials.
  { id: "private-key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----\\s*(?:[A-Za-z0-9+/=]{40,}\\s*)+/gu },
  { id: "github-token", pattern: /gh[pousr]_[A-Za-z0-9]{36,}/gu },
  // Fine-grained personal access tokens use github_pat_ and may contain underscores.
  { id: "github-fine-grained-token", pattern: /github_pat_[A-Za-z0-9_]{22,}/gu },
  { id: "aws-access-key", pattern: /AKIA[0-9A-Z]{16}/gu },
  { id: "stripe-live-secret", pattern: /sk_live_[0-9A-Za-z]{20,}/gu },
  { id: "google-api-key", pattern: /AIza[0-9A-Za-z_-]{35}/gu },
  { id: "slack-token", pattern: /xox[baprs]-[0-9A-Za-z-]{10,}/gu },
  { id: "public-secret-name", pattern: /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|TOKEN|PRIVATE|PASSWORD)[A-Z0-9_]*/gu },
];

const ALLOWED_FILES = new Set();

// Canonical documentation/test placeholders. They are shaped like credentials but
// contain obvious example markers, so they must not be reported as live secrets.
const PLACEHOLDER_MARKERS = {
  "aws-access-key": /(?:EXAMPLE|1234567890)/u,
  "stripe-live-secret": /(?:xxxx|abcdefghijklmnop)/u,
};

function isDocumentedPlaceholder(id, match) {
  return PLACEHOLDER_MARKERS[id]?.test(match) ?? false;
}

export function findCredentialMatches(source) {
  const findings = [];
  for (const { id, pattern } of PATTERNS) {
    pattern.lastIndex = 0;
    for (const match of source.matchAll(pattern)) {
      if (!isDocumentedPlaceholder(id, match[0])) findings.push({ id, value: match[0], index: match.index });
    }
  }
  return findings;
}

function trackedFiles() {
  try {
    return execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
      .split("\\0")
      .filter(Boolean);
  } catch {
    return [];
  }
}

function redact(value) {
  if (value.length <= 8) return `${value.slice(0, 2)}…(${value.length})`;
  return `${value.slice(0, 4)}…${value.slice(-2)}(${value.length})`;
}

export function scanTrackedFiles(files = trackedFiles()) {
  const findings = [];
  for (const file of files) {
    if (ALLOWED_FILES.has(file)) continue;
    if (file.endsWith(".png") || file.endsWith(".jpg") || file.endsWith(".jpeg") || file.endsWith(".webp") || file.endsWith(".pdf") || file.endsWith(".docx")) continue;
    let source;
    try {
      source = readFileSync(resolve(process.cwd(), file), "utf8");
    } catch {
      continue;
    }
    for (const match of findCredentialMatches(source)) {
      const line = source.slice(0, match.index).split(/\\r?\\n/u).length;
      findings.push({ id: match.id, file, line, sample: redact(match.value) });
    }
  }
  return findings;
}

export function checkEnvHygiene(files = trackedFiles()) {
  const errors = [];
  const trackedEnv = files.filter((file) => /(^|\\/)\\.env(?:\\.|$)/u.test(file) && !file.endsWith(".env.example"));
  for (const file of trackedEnv) errors.push(`tracked environment file must not be committed: ${file}`);
  if (!files.includes(".env.example")) errors.push(".env.example is missing");
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const findings = scanTrackedFiles();
  const envErrors = checkEnvHygiene();
  const json = process.argv.includes("--json");
  if (json) {
    console.log(JSON.stringify({ ok: findings.length === 0 && envErrors.length === 0, findings, envErrors }, null, 2));
  } else if (findings.length === 0 && envErrors.length === 0) {
    console.log("Secret boundary check OK: no high-confidence credentials in tracked files.");
  } else {
    for (const error of envErrors) console.error(`[env] ${error}`);
    for (const finding of findings) console.error(`[${finding.id}] ${finding.file}:${finding.line} ${finding.sample}`);
    console.error(`Secret boundary check failed: ${findings.length} credential finding(s), ${envErrors.length} environment issue(s).`);
  }
  if (findings.length > 0 || envErrors.length > 0) process.exitCode = 1;
}
