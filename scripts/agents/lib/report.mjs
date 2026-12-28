import { summarizeFindings } from "./policy-engine.mjs";

export function printHeader(title) {
  process.stdout.write(`\n${title}\n${"=".repeat(title.length)}\n`);
}

export function printFindings(findings, { limit = 40 } = {}) {
  if (!findings || findings.length === 0) {
    process.stdout.write("Hallazgos: ninguno\n");
    return;
  }
  const summary = summarizeFindings(findings);
  process.stdout.write(`Hallazgos: ${findings.length} (CRITICAL ${summary.CRITICAL}, HIGH ${summary.HIGH}, MEDIUM ${summary.MEDIUM}, LOW ${summary.LOW})\n`);
  const ordered = [...findings].sort((left, right) => {
    const weight = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
    return (weight[right.severity] ?? 0) - (weight[left.severity] ?? 0) || String(left.code).localeCompare(String(right.code));
  });
  for (const entry of ordered.slice(0, limit)) {
    const subject = entry.subject ? ` · ${entry.subject}` : "";
    process.stdout.write(`  [${entry.severity}] ${entry.code}${subject}\n      ${entry.detail}\n`);
  }
  if (ordered.length > limit) process.stdout.write(`  … ${ordered.length - limit} hallazgos más (usa --json para el detalle completo)\n`);
}

export function printKeyValues(entries) {
  for (const [key, value] of entries) process.stdout.write(`  ${key}: ${value}\n`);
}

export function printOutcome(result, { wrote = null, stale = false } = {}) {
  if (wrote) process.stdout.write(`Artefactos actualizados: ${wrote}\n`);
  if (stale) process.stdout.write("Los artefactos comprometidos no coinciden con el estado actual del repositorio.\n");
  process.stdout.write(`Resultado: ${result}\n`);
}
