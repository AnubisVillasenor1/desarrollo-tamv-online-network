import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { auditStaticPaths } from "../scripts/check-static-audit.mjs";

test("auditoría estática: lib nuevos pasan la heurística", () => {
  // Alcance: solo los módulos nuevos de adjuntos. Auditar todo lib/ marca
  // lecturas legítimas de process.env/red del monolito vigente; la auditoría
  // AST de main (lib/isabella/static-audit.ts) cubre el árbol completo.
  const result = auditStaticPaths([
    "lib/architecture/on-spend-risk.ts",
    "lib/environments/programgen.ts",
    "lib/governance/canonical-json.ts",
    "lib/governance/crown.ts",
    "lib/governance/operations-gates.ts",
    "lib/hcu/audit.ts",
    "lib/isabella/scratchpad.ts",
    "lib/proofs/formal-gate.ts",
    "lib/research/source-registry.ts",
  ]);
  assert.equal(result.ok, true, JSON.stringify(result.findings));
  assert.equal(result.heuristic, true);
  assert.ok(result.files_scanned >= 8);
});

test("auditoría estática: fixture malo en tmp falla con reglas nombradas", () => {
  const dir = mkdtempSync(join(tmpdir(), "tamv-static-audit-"));
  const bad = join(dir, "bad.ts");
  writeFileSync(bad, [
    "export const x = eval('1+1');",
    "export const y = Math.random();",
    "export const z = process.env.SECRET;",
  ].join("\n"));
  const result = auditStaticPaths([bad]);
  assert.equal(result.ok, false);
  const rules = result.findings.map((f) => f.rule);
  assert.ok(rules.includes("eval"));
  assert.ok(rules.includes("math-random"));
  assert.ok(rules.includes("process-env"));
});
