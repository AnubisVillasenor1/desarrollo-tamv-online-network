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

function stripJsonComments(source) {
  let output = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < source.length; i += 1) {
    const current = source[i];
    const next = source[i + 1];

    if (inString) {
      output += current;
      if (escaped) escaped = false;
      else if (current === "\\") escaped = true;
      else if (current === '"') inString = false;
      continue;
    }

    if (current === '"') {
      inString = true;
      output += current;
      continue;
    }

    if (current === "/" && next === "/") {
      output += "  ";
      i += 2;
      while (i < source.length && source[i] !== "\n" && source[i] !== "\r") {
        output += " ";
        i += 1;
      }
      if (i < source.length) {
        output += source[i];
        if (source[i] === "\r" && source[i + 1] === "\n") {
          output += "\n";
          i += 1;
        }
      }
      continue;
    }

    if (current === "/" && next === "*") {
      output += "  ";
      i += 2;
      let closed = false;
      while (i < source.length) {
        if (source[i] === "*" && source[i + 1] === "/") {
          output += "  ";
          i += 1;
          closed = true;
          break;
        }
        output += source[i] === "\n" || source[i] === "\r" ? source[i] : " ";
        i += 1;
      }
      if (!closed) throw new SyntaxError("JSONC contiene un comentario de bloque sin cerrar");
      continue;
    }

    output += current;
  }

  if (inString) throw new SyntaxError("JSONC contiene una cadena sin cerrar");
  return output;
}

function removeTrailingCommas(source) {
  let output = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < source.length; i += 1) {
    const current = source[i];

    if (inString) {
      output += current;
      if (escaped) escaped = false;
      else if (current === "\\") escaped = true;
      else if (current === '"') inString = false;
      continue;
    }

    if (current === '"') {
      inString = true;
      output += current;
      continue;
    }

    if (current === ",") {
      let next = i + 1;
      while (next < source.length && /\s/u.test(source[next])) next += 1;
      if (source[next] === "]" || source[next] === "}") continue;
    }

    output += current;
  }

  return output;
}

function parseJsonc(source) {
  return JSON.parse(removeTrailingCommas(stripJsonComments(source)));
}

async function loadProjectConfig() {
  const source = await readFile(path.join(root, "opencode.jsonc"), "utf8");
  const config = parseJsonc(source);
  assert.ok(config && typeof config === "object" && !Array.isArray(config), "opencode.jsonc debe contener un objeto");
  assert.ok(Array.isArray(config.permissions), "opencode.jsonc debe definir permissions");
  assert.ok(config.agents && typeof config.agents === "object", "opencode.jsonc debe definir agents");
  return config;
}

async function loadProjectPermissions() {
  return (await loadProjectConfig()).permissions;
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


test("el parser JSONC ignora comentarios y comas finales sin alterar cadenas", () => {
  const parsed = parseJsonc(`{
    // Esta regla comentada no debe activar grep.
    "url": "https://example.invalid/a//b",
    /* Tampoco debe leerse este objeto como una regla activa:
       { "action": "grep", "resource": "*", "effect": "allow" }
    */
    "permissions": [
      { "effect": "deny", "resource": "*", "action": "grep" },
    ],
  }`);
  assert.equal(parsed.url, "https://example.invalid/a//b");
  assert.deepEqual(parsed.permissions, [{ effect: "deny", resource: "*", action: "grep" }]);
});

test("la política global bloquea secretos anidados y grep sin depender de regex sobre JSONC", async () => {
  const config = await loadProjectConfig();
  const rules = config.permissions;
  assert.equal(effectivePermission(rules, "read", "README.md"), "allow");
  assert.equal(effectivePermission(rules, "read", ".env.example"), "allow");
  for (const secretPath of [".env", ".env.local", "server.env.production", "cert.pem", "private.key", "secrets/private.json", "config/secrets/private.json", "config/runtime/secrets/private.json"]) {
    assert.equal(effectivePermission(rules, "read", secretPath), "deny", `la política global debe denegar lectura: ${secretPath}`);
  }
  for (const query of ["API_KEY", "PRIVATE_TOKEN"]) {
    assert.equal(effectivePermission(rules, "grep", query), "deny", `grep global debe denegarse: ${query}`);
  }
  assert.equal(rules.some((rule) => rule.action === "grep" && rule.effect !== "deny"), false,
    "la política global no debe contener una autorización grep activa");

  const hardShellCommands = [
    "git push origin main",
    "sudo apt install package",
    "rm -rf data",
    "curl https://example.invalid",
    "wget https://example.invalid",
  ];
  for (const agentName of ["tamv-plan", "tamv-build"]) {
    const agent = config.agents[agentName];
    assert.ok(agent && Array.isArray(agent.permissions), `${agentName} debe declarar permissions`);
    const combined = [...rules, ...agent.permissions];
    for (const command of hardShellCommands) {
      assert.equal(effectivePermission(combined, "shell", command), "deny",
        `${agentName} no debe reabrir el comando prohibido: ${command}`);
    }
    assert.equal(effectivePermission(combined, "grep", "API_KEY"), "deny", `${agentName} no debe reabrir grep`);
  }

  const planPermissions = [...rules, ...config.agents["tamv-plan"].permissions];
  assert.equal(effectivePermission(planPermissions, "edit", ".env"), "deny");
  assert.equal(effectivePermission(planPermissions, "edit", ".env.local"), "deny");
  assert.equal(effectivePermission(planPermissions, "edit", ".env.example"), "deny",
    "tamv-plan debe seguir siendo de solo propuesta, sin edición de plantilla");

  const buildPermissions = [...rules, ...config.agents["tamv-build"].permissions];
  assert.equal(effectivePermission(buildPermissions, "edit", ".env"), "deny");
  assert.equal(effectivePermission(buildPermissions, "edit", ".env.local"), "deny");
  assert.equal(effectivePermission(buildPermissions, "edit", ".env.example"), "ask",
    "tamv-build puede editar la plantilla solo tras aprobación explícita");
});

test("el orquestador limita la delegación y se conserva el agente predeterminado", async () => {
  const { rules: orchestrator } = await loadAgent("crown-orchestrator.md");
  assert.equal(effectivePermission(orchestrator, "subagent", "unlisted-agent"), "deny",
    "el orquestador debe denegar subagentes no incluidos en la allowlist");
  assert.equal(effectivePermission(orchestrator, "subagent", "implementation-engineer"), "allow",
    "el implementador debe seguir estando autorizado");
  assert.equal(effectivePermission(orchestrator, "subagent", "reviewer"), "allow",
    "el revisor debe seguir estando autorizado");
  const config = await loadProjectConfig();
  assert.equal(config.default_agent, "tamv-plan");
});
