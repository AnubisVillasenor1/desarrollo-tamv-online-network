import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const agentsDir = path.join(root, ".opencode", "agents");
const expected = [
  "aks-readiness.md",
  "architecture-auditor.md",
  "bookpi-provenance.md",
  "browser-auditor.md",
  "crown-orchestrator.md",
  "implementation-engineer.md",
  "integration-planner.md",
  "qa-test-designer.md",
  "reviewer.md",
  "security-auditor.md",
];

test("los diez perfiles nativos TAMV existen", async () => {
  const names = (await readdir(agentsDir)).filter((name) => name.endsWith(".md")).sort();
  for (const name of expected) assert.ok(names.includes(name), `falta ${name}`);
});

test("cada perfil contiene frontmatter y contrato de salida", async () => {
  for (const name of expected) {
    const source = await readFile(path.join(agentsDir, name), "utf8");
    assert.ok(source.startsWith("---\n"), `${name}: falta frontmatter`);
    assert.ok(source.includes("\n---\n"), `${name}: frontmatter sin cierre`);
    assert.match(source, /## Contrato de salida/);
  }
});

test("los ocho agentes de auditoría son de solo lectura", async () => {
  const readonly = expected.filter((name) => !["crown-orchestrator.md", "implementation-engineer.md"].includes(name));
  for (const name of readonly) {
    const source = await readFile(path.join(agentsDir, name), "utf8");
    assert.match(source, /action: "\*"\s+resource: "\*"\s+effect: deny/);
    assert.match(source, /action: read\s+resource: "\*"\s+effect: allow/);
    assert.doesNotMatch(source, /action: shell\s+resource: "\*"\s+effect: allow/);
    assert.doesNotMatch(source, /action: edit\s+resource: "\*"\s+effect: allow/);
  }
});

test("el orquestador limita la delegación y el predeterminado del repo se conserva", async () => {
  const orchestrator = await readFile(path.join(agentsDir, "crown-orchestrator.md"), "utf8");
  const config = await readFile(path.join(root, "opencode.jsonc"), "utf8");
  assert.match(orchestrator, /resource: "\*"\s+effect: deny\s+- action: subagent/);
  assert.match(orchestrator, /resource: "implementation-engineer"\s+effect: allow/);
  assert.match(config, /"default_agent":\s*"tamv-plan"/);
});
