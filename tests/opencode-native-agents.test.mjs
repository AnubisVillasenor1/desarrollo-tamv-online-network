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
const readonly = expected.filter((name) => !["crown-orchestrator.md", "implementation-engineer.md"].includes(name));
const sensitiveReadRules = [
  /action: read\s+resource: "\*\.env"\s+effect: deny/,
  /action: read\s+resource: "\*\.env\.\*"\s+effect: deny/,
  /action: read\s+resource: "\*\.pem"\s+effect: deny/,
  /action: read\s+resource: "\*\.key"\s+effect: deny/,
  /action: read\s+resource: "secrets\/\*"\s+effect: deny/,
];
const hardDenyRules = [
  /action: external_directory\s+resource: "\*"\s+effect: deny/,
  /action: edit\s+resource: "\*\.env"\s+effect: deny/,
  /action: edit\s+resource: "\*\.env\.\*"\s+effect: deny/,
  /action: shell\s+resource: "git push \*"\s+effect: deny/,
  /action: shell\s+resource: "sudo \*"\s+effect: deny/,
  /action: shell\s+resource: "rm \*"\s+effect: deny/,
  /action: shell\s+resource: "curl \*"\s+effect: deny/,
  /action: shell\s+resource: "wget \*"\s+effect: deny/,
];
const readPermissions = async (name) => {
  const source = await readFile(path.join(agentsDir, name), "utf8");
  assert.ok(source.startsWith("---\n"), `${name}: falta frontmatter`);
  const end = source.indexOf("\n---\n", 4);
  assert.ok(end > 0, `${name}: frontmatter sin cierre`);
  assert.match(source, /## Contrato de salida/);
  return source.slice(4, end);
};

test("los diez perfiles nativos TAMV existen", async () => {
  const names = (await readdir(agentsDir)).filter((name) => name.endsWith(".md")).sort();
  for (const name of expected) assert.ok(names.includes(name), `falta ${name}`);
});

test("cada perfil contiene frontmatter válido y contrato de salida", async () => {
  for (const name of expected) await readPermissions(name);
});

test("los ocho agentes de auditoría preservan las denegaciones de archivos sensibles", async () => {
  for (const name of readonly) {
    const permissions = await readPermissions(name);
    const broadRead = permissions.indexOf('action: read\n    resource: "*"\n    effect: allow');
    assert.ok(broadRead >= 0, `${name}: falta read allow para archivos de trabajo`);
    assert.doesNotMatch(permissions, /action: shell\s+resource: "[^"]+"\s+effect: allow/, `${name}: shell allow prohibido`);
    assert.doesNotMatch(permissions, /action: edit\s+resource: "[^"]+"\s+effect: allow/, `${name}: edit allow prohibido`);
    for (const rule of sensitiveReadRules) {
      const match = permissions.match(rule);
      assert.ok(match, `${name}: falta denegación sensible ${rule}`);
      assert.ok(permissions.indexOf(match[0]) > broadRead, `${name}: la denegación debe prevalecer sobre read * allow`);
    }
  }
});

test("orquestador e implementador conservan denegaciones de seguridad dentro del frontmatter", async () => {
  for (const name of ["crown-orchestrator.md", "implementation-engineer.md"]) {
    const permissions = await readPermissions(name);
    for (const rule of hardDenyRules) assert.match(permissions, rule, `${name}: falta ${rule}`);
    for (const rule of hardDenyRules.slice(1)) {
      const deny = permissions.match(rule);
      const asks = [...permissions.matchAll(/effect: ask/g)].map((m) => m.index);
      assert.ok(deny && asks.some((index) => index < deny.index), `${name}: la denegación debe prevalecer sobre ask`);
    }
  }
  const orchestrator = await readPermissions("crown-orchestrator.md");
  const wildcardDeny = orchestrator.indexOf('action: subagent\n    resource: "*"\n    effect: deny');
  assert.ok(wildcardDeny >= 0, "el orquestador debe denegar subagentes por defecto");
  assert.doesNotMatch(orchestrator.slice(wildcardDeny + 1), /action: subagent\s+resource: "\*"\s+effect: allow/, "ninguna regla posterior debe abrir todos los subagentes");
  assert.match(orchestrator, /resource: "implementation-engineer"\s+effect: allow/);
});

test("el agente predeterminado del repositorio se conserva", async () => {
  const config = await readFile(path.join(root, "opencode.jsonc"), "utf8");
  assert.match(config, /"default_agent":\s*"tamv-plan"/);
});

test("grep de agentes solicita aprobación porque su permiso no es sensible a la ruta", async () => {
  for (const name of expected) {
    const permissions = await readPermissions(name);
    if (!/action: grep/.test(permissions)) continue;
    assert.match(permissions, /action: grep\s+resource: "\*"\s+effect: ask/, name + ": grep debe requerir aprobación");
    assert.doesNotMatch(permissions, /action: grep\s+resource: "\*"\s+effect: allow/, name + ": grep no debe autorizarse globalmente");
  }
});
