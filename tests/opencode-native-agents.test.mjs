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

function unquote(value) {
  const trimmed = value.trim();
  return trimmed.startsWith('"') && trimmed.endsWith('"') ? trimmed.slice(1, -1) : trimmed;
}

async function loadAgent(name) {
  const source = await readFile(path.join(agentsDir, name), "utf8");
  assert.ok(source.startsWith("---\n"), `${name}: falta frontmatter`);
  const end = source.indexOf("\n---\n", 4);
  assert.ok(end > 0, `${name}: frontmatter sin cierre`);
  assert.match(source, /## Contrato de salida/);

  const lines = source.slice(4, end).split("\n");
  const rules = [];
  for (let i = 0; i < lines.length; i += 1) {
    const actionMatch = /^\s*-\s+action:\s*(.+)$/.exec(lines[i]);
    if (!actionMatch) continue;
    const resourceMatch = /^\s+resource:\s*(.+)$/.exec(lines[i + 1] ?? "");
    const effectMatch = /^\s+effect:\s*(allow|ask|deny)\s*$/.exec(lines[i + 2] ?? "");
    assert.ok(resourceMatch && effectMatch, `${name}: regla de permisos mal formada en la línea ${i + 1}`);
    rules.push({ action: unquote(actionMatch[1]), resource: unquote(resourceMatch[1]), effect: effectMatch[1] });
    i += 2;
  }
  return { source, rules };
}

function parsePermissions(source) {
  const rules = [];
  const matcher = /\{\s*"action":\s*"([^"]+)"\s*,\s*"resource":\s*"([^"]+)"\s*,\s*"effect":\s*"(allow|ask|deny)"\s*\}/g;
  for (const match of source.matchAll(matcher)) {
    rules.push({ action: match[1], resource: match[2], effect: match[3] });
  }
  return rules;
}

async function loadProjectPermissions() {
  const config = await readFile(path.join(root, "opencode.jsonc"), "utf8");
  const start = config.indexOf('"permissions": [');
  const end = config.indexOf('],\n  "policies":', start);
  assert.ok(start >= 0 && end > start, "opencode.jsonc: no se pudo aislar el arreglo permissions");
  return parsePermissions(config.slice(start, end));
}

function globMatches(pattern, value) {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${escaped}$`).test(value);
}

// OpenCode applies the last matching rule. Model that precedence instead of
// asserting that a deny happens to exist somewhere in the frontmatter.
function effectivePermission(rules, action, resource) {
  let effect = null;
  for (const rule of rules) {
    if ((rule.action === "*" || rule.action === action) && globMatches(rule.resource, resource)) {
      effect = rule.effect;
    }
  }
  return effect;
}

test("los diez perfiles nativos TAMV existen", async () => {
  const names = (await readdir(agentsDir)).filter((name) => name.endsWith(".md")).sort();
  for (const name of expected) assert.ok(names.includes(name), `falta ${name}`);
});

test("cada perfil contiene frontmatter estructurado y contrato de salida", async () => {
  for (const name of expected) await loadAgent(name);
});

test("los ocho agentes de auditoría son de solo lectura y no pueden leer secretos", async () => {
  for (const name of readonly) {
    const { rules } = await loadAgent(name);
    assert.ok(rules.some((rule) => rule.action === "*" && rule.resource === "*" && rule.effect === "deny"),
      `${name}: falta la denegación global de permisos`);
    assert.equal(effectivePermission(rules, "read", "README.md"), "allow", `${name}: lectura ordinaria debe permitirse`);
    assert.equal(effectivePermission(rules, "read", ".env.example"), "allow", `${name}: la plantilla versionada debe ser legible`);
    for (const secretPath of [".env", ".env.local", "service.env.production", "cert.pem", "private.key", "secrets/private.json", "config/secrets/private.json", "config/runtime/secrets/private.json"]) {
      assert.equal(effectivePermission(rules, "read", secretPath), "deny",
        `${name}: la última regla coincidente debe denegar ${secretPath}`);
    }
    assert.equal(effectivePermission(rules, "grep", "API_KEY"), "deny", `${name}: grep no puede extraer líneas de archivos no visibles por ruta`);
    assert.equal(effectivePermission(rules, "grep", "PRIVATE_TOKEN"), "deny", `${name}: grep debe quedar denegado por capacidad, no por patrón de ruta`);
    assert.equal(rules.some((rule) => rule.action === "grep" && rule.effect !== "deny"), false,
      `${name}: grep no debe autorizarse si no puede limitar resultados por ruta`);
    assert.equal(effectivePermission(rules, "shell", "git status --short"), "deny", `${name}: shell debe seguir denegado`);
    assert.equal(effectivePermission(rules, "edit", "src/example.ts"), "deny", `${name}: edición debe seguir denegada`);
    assert.equal(effectivePermission(rules, "edit", ".env.example"), "deny", `${name}: los agentes de lectura no pueden editar plantillas`);
  }
});

test("las denegaciones de los perfiles privilegiados prevalecen sobre ask", async () => {
  for (const name of ["crown-orchestrator.md", "implementation-engineer.md"]) {
    const { rules } = await loadAgent(name);
    assert.equal(effectivePermission(rules, "external_directory", "/tmp/outside"), "deny", `${name}: directorios externos`);
    assert.equal(effectivePermission(rules, "read", ".env.example"), "allow", `${name}: la plantilla versionada debe ser legible`);
    for (const secretPath of [".env", ".env.local", "service.env.production", "cert.pem", "private.key", "secrets/private.json", "config/secrets/private.json", "config/runtime/secrets/private.json"]) {
      assert.equal(effectivePermission(rules, "read", secretPath), "deny", `${name}: lectura sensible prohibida para ${secretPath}`);
    }
    assert.equal(effectivePermission(rules, "grep", "API_KEY"), "deny", `${name}: grep no puede extraer contenido fuera de las denegaciones de read`);
    assert.equal(effectivePermission(rules, "grep", "PRIVATE_TOKEN"), "deny", `${name}: grep debe quedar denegado por capacidad`);
    assert.equal(rules.some((rule) => rule.action === "grep" && rule.effect !== "deny"), false,
      `${name}: no debe existir ningún permiso grep menos restrictivo que deny`);
    assert.equal(effectivePermission(rules, "edit", ".env"), "deny", `${name}: .env`);
    assert.equal(effectivePermission(rules, "edit", ".env.local"), "deny", `${name}: .env.local`);
    assert.equal(effectivePermission(rules, "shell", "git push origin main"), "deny", `${name}: git push`);
    assert.equal(effectivePermission(rules, "shell", "sudo apt install package"), "deny", `${name}: sudo`);
    assert.equal(effectivePermission(rules, "shell", "rm -rf data"), "deny", `${name}: rm`);
    assert.equal(effectivePermission(rules, "shell", "curl https://example.invalid"), "deny", `${name}: curl`);
    assert.equal(effectivePermission(rules, "shell", "wget https://example.invalid"), "deny", `${name}: wget`);
    assert.equal(effectivePermission(rules, "edit", ".env.example"), "ask",
      `${name}: solo las plantillas versionadas pueden editarse con aprobación`);
  }
});


test("la política global también bloquea lecturas y búsquedas de secretos anidados", async () => {
  const rules = await loadProjectPermissions();
  assert.equal(effectivePermission(rules, "read", "README.md"), "allow");
  assert.equal(effectivePermission(rules, "read", ".env.example"), "allow");
  for (const secretPath of [".env", ".env.local", "server.env.production", "cert.pem", "private.key", "secrets/private.json", "config/secrets/private.json", "config/runtime/secrets/private.json"]) {
    assert.equal(effectivePermission(rules, "read", secretPath), "deny", `la política global debe denegar lectura: ${secretPath}`);
  }
  assert.equal(effectivePermission(rules, "grep", "API_KEY"), "deny", "grep global debe denegarse porque no autoriza por ruta");
  assert.equal(effectivePermission(rules, "grep", "PRIVATE_TOKEN"), "deny", "grep global no debe exponer coincidencias privadas");
  assert.equal(rules.some((rule) => rule.action === "grep" && rule.effect !== "deny"), false,
    "la política global no debe contener una autorización grep que anule el deny final");
});

test("el orquestador limita la delegación y se conserva el agente predeterminado", async () => {
  const { rules: orchestrator } = await loadAgent("crown-orchestrator.md");
  assert.equal(effectivePermission(orchestrator, "subagent", "unlisted-agent"), "deny",
    "el orquestador debe denegar subagentes no incluidos en la allowlist");
  assert.equal(effectivePermission(orchestrator, "subagent", "implementation-engineer"), "allow",
    "el implementador debe seguir estando autorizado");
  assert.equal(effectivePermission(orchestrator, "subagent", "reviewer"), "allow",
    "el revisor debe seguir estando autorizado");
  const config = await readFile(path.join(root, "opencode.jsonc"), "utf8");
  assert.match(config, /"default_agent":\s*"tamv-plan"/);
});
