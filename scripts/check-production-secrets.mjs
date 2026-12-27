import { inspectProductionConfig } from "../lib/ops/production-config.ts";

const report = inspectProductionConfig();
for (const check of report.checks) {
  process.stdout.write(`${check.ready ? "PASS" : "BLOCKED"} ${check.name}: ${check.detail}\n`);
}
process.stdout.write(`Production secret configuration: ${report.ready ? "READY" : "BLOCKED"}\n`);
if (!report.ready) process.exitCode = 1;
