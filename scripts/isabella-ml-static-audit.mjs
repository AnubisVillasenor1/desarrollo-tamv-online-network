#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { auditCodeWithAST } from "../lib/isabella/static-audit.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const paths = [
  "lib/isabella/native-ml.ts",
  "lib/isabella/mlops-crypto.ts",
  "lib/isabella/mlops-metrics.ts",
  "lib/isabella/mlops-policy.ts",
  "lib/isabella/mlops-store.ts",
  "app/api/v1/isabella/ml/registry/route.ts",
  "app/api/v1/isabella/ml/models/[id]/promote/route.ts",
  "app/api/v1/isabella/ml/predict/route.ts",
  "app/api/v1/isabella/ml/evaluate/route.ts",
  "app/api/v1/isabella/ml/drift/route.ts",
  "app/api/v1/isabella/ml/jobs/route.ts",
  "app/api/v1/isabella/ml/train/route.ts",
  "app/api/v1/isabella/ml/models/[id]/approve/route.ts",
];

const results = paths.map((path) => {
  const source = readFileSync(resolve(root, path), "utf8");
  return { path, report: auditCodeWithAST(source, path) };
});
const auditSha256 = createHash("sha256")
  .update(JSON.stringify(results.map(({ path, report }) => ({ path, sourceHash: report.sourceHash, verdict: report.verdict, violations: report.violations }))))
  .digest("hex");
const violations = results.flatMap(({ path, report }) => report.violations.map((item) => ({ path, ...item })));
const result = {
  schema: "tamv.isabella.ml-static-audit.v1",
  ok: violations.length === 0,
  heuristic: true,
  auditSha256,
  filesScanned: results.length,
  violationCount: violations.length,
  violations,
  disclaimer: "AST audit only checks the configured SVP rules; it is not a general security certification.",
};
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
if (!result.ok) process.exitCode = 1;

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  // All work is intentionally performed above so this script also works in CI.
}
