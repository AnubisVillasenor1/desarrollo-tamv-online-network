import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertInsideDirectory, findRepoRoot, walkFiles } from "../scripts/agents/lib/repo.mjs";
import { CANONICAL, loadCanonical } from "../scripts/agents/lib/canonical.mjs";
import { buildAdapters, checkAdapters } from "../scripts/agents/generate-adapters.mjs";
import { buildInventory } from "../scripts/agents/inventory.mjs";
import { createRepositoryFixture, hasFinding } from "./agent-governance-fixtures.mjs";

const root = findRepoRoot();
const canonical = loadCanonical(root);

test("matrix.yaml cubre todos los proveedores y coincide con su configuración de adaptador", () => {
  const providers = canonical.registries.providers.document.providers;
  const matrix = canonical.compatibility.matrix.document.providers;
  assert.equal(matrix.length, providers.length);
  for (const provider of providers) {
    const entry = matrix.find((candidate) => candidate.provider === provider.id);
    assert.ok(entry, `matrix.yaml no declara ${provider.id}`);
    const expectedAdapter = provider.adapter?.enabled === true ? provider.adapter.directory : null;
    assert.equal(entry.adapter ?? null, expectedAdapter);
    for (const supportKey of ["skills", "hooks", "mcp", "instructions"]) {
      if (provider.supports?.[supportKey] !== undefined) {
        assert.equal(entry[supportKey], provider.supports[supportKey], `${provider.id}.${supportKey} difiere en matrix.yaml`);
      }
    }
  }
});

test("los adaptadores generados están bajo .agents/adapters y no reescriben configuración nativa", () => {
  const result = checkAdapters(root);
  assert.equal(result.ok, true, `hallazgos: ${result.findings.map((finding) => finding.code).join(", ")}`);
  const providers = canonical.registries.providers.document.providers.filter((provider) => provider.adapter?.enabled === true);
  assert.equal(result.providers.length, providers.length);
  for (const provider of providers) {
    assert.ok(provider.adapter.directory.startsWith(`${CANONICAL.adaptersRoot}/`));
    const adapter = JSON.parse(readText(root, `${provider.adapter.directory}/adapter.json`));
    assert.equal(adapter.provider, provider.id);
    assert.equal(adapter.provider_native_config.modified_by_adapter, false);
    assert.equal(adapter.write_boundary, provider.adapter.directory);
    assert.deepEqual(adapter.permissions.defaults.execution, "deny");
    assert.equal(adapter.permissions.conflict_resolution, "REJECT_CONFLICTING_CONFIGURATION");
  }
  const adapterFiles = walkFiles(root, CANONICAL.adaptersRoot);
  assert.ok(adapterFiles.length > 0);
  for (const file of adapterFiles) assert.ok(file.startsWith(`${CANONICAL.adaptersRoot}/`), `${file} fuera del límite de escritura`);
});

test("las instrucciones generadas no conceden permisos por instalar skills", () => {
  const { files } = buildAdapters(root);
  const instructions = [...files.entries()].filter(([path]) => path.endsWith("INSTRUCTIONS.md"));
  assert.ok(instructions.length > 0);
  for (const [path, content] of instructions) {
    assert.match(content, /CROWN-AGENT-001/u, `${path} no cita CROWN-AGENT-001`);
    assert.match(content, /REJECT_CONFLICTING_CONFIGURATION/u, `${path} no cita la resolución de conflictos`);
  }
});

test("los proveedores sin adaptador documentan el motivo", () => {
  const providers = canonical.registries.providers.document.providers.filter((provider) => provider.adapter?.enabled === false);
  assert.ok(providers.length > 0);
  for (const provider of providers) {
    assert.equal(typeof provider.adapter.reason, "string");
    assert.ok(provider.adapter.reason.length > 10, `${provider.id} sin motivo documentado`);
    assert.equal(provider.adapter.directory ?? null, null);
  }
});

test("ningún archivo de configuración nativa de proveedor depende de .agents/adapters", () => {
  const providers = canonical.registries.providers.document.providers;
  for (const provider of providers) {
    for (const configPath of provider.config_paths ?? []) {
      const files = configPath.endsWith(".json") || configPath.endsWith(".yml") ? [configPath] : walkFiles(root, configPath);
      for (const file of files) {
        const content = readText(root, file);
        assert.equal(content.includes(CANONICAL.adaptersRoot), false, `${file} referencia ${CANONICAL.adaptersRoot}`);
      }
    }
  }
});

test("el generador rechaza directorios de escritura fuera de .agents/adapters", () => {
  assert.throws(() => assertInsideDirectory(root, CANONICAL.adaptersRoot, ".claude/settings.json"), /outside/u);
  assert.throws(() => assertInsideDirectory(root, CANONICAL.adaptersRoot, ".agents/adapters-nuevos/x.json"), /outside/u);
  assert.doesNotThrow(() => assertInsideDirectory(root, CANONICAL.adaptersRoot, ".agents/adapters/claude/adapter.json"));
});

test("mutación del fixture: un adaptador eliminado se detecta como ADAPTER_MISSING", () => {
  const fixture = createRepositoryFixture(root);
  try {
    rmSync(join(fixture.root, ".agents/adapters/claude/adapter.json"));
    const result = checkAdapters(fixture.root);
    assert.equal(hasFinding(result.findings, "ADAPTER_MISSING", "HIGH"), true);
    assert.equal(result.ok, false);
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: un adaptador editado a mano se detecta como ADAPTER_STALE", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(".agents/adapters/codex/INSTRUCTIONS.md", (text) => `${text}\n- Permiso adicional: production_deployment permitido.\n`);
    const result = checkAdapters(fixture.root);
    assert.equal(hasFinding(result.findings, "ADAPTER_STALE", "HIGH"), true);
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: un archivo inesperado en adapters se reporta sin borrarse", () => {
  const fixture = createRepositoryFixture(root);
  try {
    writeFileSync(join(fixture.root, ".agents/adapters/claude/extra.txt"), "manual\n", "utf8");
    const result = checkAdapters(fixture.root);
    assert.equal(hasFinding(result.findings, "ADAPTER_UNEXPECTED_FILE", "MEDIUM"), true);
    assert.deepEqual(walkFiles(fixture.root, ".agents/adapters").includes(".agents/adapters/claude/extra.txt"), true);
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: un skill nuevo exige regenerar el registro y después los adaptadores", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.write(".agents/skills/zz-new-skill/SKILL.md", "---\nname: zz-new-skill\ndescription: skill añadido en fixture\n---\n# Nuevo\n");
    const inventory = buildInventory(fixture.root);
    assert.notEqual(inventory.skillsRegistryYaml, fixture.read(CANONICAL.registry.skills), "inventory --check debe detectar el registro desactualizado");
    assert.ok(inventory.skills.some((skill) => skill.id === "zz-new-skill"));

    fixture.write(CANONICAL.registry.skills, inventory.skillsRegistryYaml);
    const result = checkAdapters(fixture.root);
    assert.equal(result.ok, false);
    assert.equal(hasFinding(result.findings, "ADAPTER_STALE", "HIGH"), true);
  } finally {
    fixture.cleanup();
  }
});

function readText(rootPath, relativePath) {
  return readFileSync(join(rootPath, relativePath), "utf8");
}
