import test from "node:test";
import assert from "node:assert/strict";
import { findRepoRoot } from "../scripts/agents/lib/repo.mjs";
import { CANONICAL, loadCanonical } from "../scripts/agents/lib/canonical.mjs";
import { collectPolicyConflicts, evaluateMcpConflicts } from "../scripts/agents/lib/policy-engine.mjs";
import { assertSupportedSchema, SchemaDefinitionError, validateAgainstSchema } from "../scripts/agents/lib/schema.mjs";
import { parseYaml, stringifyYaml, YamlError } from "../scripts/agents/lib/yaml.mjs";
import { validateConfiguration } from "../scripts/agents/validate-config.mjs";
import { detectDuplicates } from "../scripts/agents/detect-duplicates.mjs";
import { createRepositoryFixture, hasFinding } from "./agent-governance-fixtures.mjs";

const root = findRepoRoot();

test("el parser YAML soporta el subconjunto declarado", () => {
  const document = parseYaml(
    [
      "# comentario",
      "name: demo",
      "flag: true",
      "disabled: false",
      "count: 3",
      "empty: null",
      "quoted: \"a: b # no es comentario\"",
      "single: 'it''s'",
      "list: [a, \"b, c\", 2]",
      "map:",
      "  nested:",
      "    value: 1",
      "sequence:",
      "  - id: first",
      "    enabled: true",
      "  - id: second",
      "  - plain",
      "folded: >",
      "  línea uno",
      "  línea dos",
      "literal: |-",
      "  a",
      "  b",
    ].join("\n"),
  );
  assert.equal(document.name, "demo");
  assert.equal(document.flag, true);
  assert.equal(document.disabled, false);
  assert.equal(document.count, 3);
  assert.equal(document.empty, null);
  assert.equal(document.quoted, "a: b # no es comentario");
  assert.equal(document.single, "it's");
  assert.deepEqual(document.list, ["a", "b, c", 2]);
  assert.deepEqual(document.map, { nested: { value: 1 } });
  assert.deepEqual(document.sequence, [{ id: "first", enabled: true }, { id: "second" }, "plain"]);
  assert.equal(document.folded, "línea uno línea dos\n");
  assert.equal(document.literal, "a\nb");
});

test("el parser YAML rechaza construcciones inseguras o ambiguas (fail-closed)", () => {
  assert.throws(() => parseYaml("a: 1\na: 2\n"), (error) => error instanceof YamlError && /Duplicate key/u.test(error.message));
  assert.throws(() => parseYaml("a: &anchor value\n"), YamlError);
  assert.throws(() => parseYaml("a: *alias\n"), YamlError);
  assert.throws(() => parseYaml("a: !tag value\n"), YamlError);
  assert.throws(() => parseYaml("a:\n\tb: 1\n"), YamlError);
  assert.throws(() => parseYaml("a: [1, 2\n"), YamlError);
});

test("stringifyYaml y parseYaml hacen round-trip de estructuras JSON", () => {
  const value = {
    schema_version: "1.0.0",
    registry: { name: "tamv-genesis", governance: "CROWN" },
    entries: [
      { id: "alpha", enabled: true, permissions: ["bash:git"], nested: { deep: [1, 2, 3] } },
      { id: "beta", enabled: false, note: "texto con: dos puntos y # numeral" },
    ],
    empty_list: [],
    empty_map: {},
  };
  assert.deepEqual(parseYaml(stringifyYaml(value)), value);
});

test("el validador de esquemas rechaza palabras clave no soportadas", () => {
  assert.throws(() => assertSupportedSchema({ type: "string", format: "uri" }), SchemaDefinitionError);
  assert.doesNotThrow(() => assertSupportedSchema({ type: "object", properties: { id: { type: "string", pattern: "^a$" } }, required: ["id"], additionalProperties: false }));
});

test("el validador de esquemas aplica tipo, enum, pattern, additionalProperties y oneOf", () => {
  const schema = {
    type: "object",
    additionalProperties: false,
    required: ["id", "mode"],
    properties: {
      id: { type: "string", pattern: "^[a-z]+$" },
      mode: { oneOf: [{ const: "a" }, { const: "b" }] },
      count: { type: "integer", minimum: 1 },
    },
  };
  assert.deepEqual(validateAgainstSchema(schema, { id: "abc", mode: "a" }), []);
  assert.equal(validateAgainstSchema(schema, { id: "ABC", mode: "a" }).length, 1);
  assert.equal(validateAgainstSchema(schema, { id: "abc", mode: "c" }).length, 1);
  assert.equal(validateAgainstSchema(schema, { id: "abc", mode: "a", extra: true }).length, 1);
  assert.equal(validateAgainstSchema(schema, { id: "abc", mode: "a", count: 0 }).length, 1);
  assert.equal(validateAgainstSchema(schema, { id: "abc" }).length, 1);
});

test("el motor de conflictos detecta políticas incompatibles sin elegir la más permisiva", () => {
  const findings = collectPolicyConflicts([
    { path: "genesis/policies/deployment-policy.yaml", document: { deployment: { production: { approval_required: true } } } },
    { path: "genesis/policies/crown-policy.yaml", document: { deployment: { production: { approval_required: false } } } },
  ]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].code, "POLICY_CONFLICT");
  assert.equal(findings[0].severity, "CRITICAL");
  assert.equal(findings[0].subject, "deployment.production.approval_required");
  assert.equal(findings[0].canonical_authority, "genesis/policies/deployment-policy.yaml");
  assert.equal(findings[0].resolution, "REJECT_CONFLICTING_CONFIGURATION");
  assert.equal(findings[0].requires_human_review, true);
});

test("valores idénticos en políticas distintas no son conflicto", () => {
  const findings = collectPolicyConflicts([
    { path: "genesis/policies/a-policy.yaml", document: { deployment: { production: { approval_required: true } } } },
    { path: "genesis/policies/b-policy.yaml", document: { deployment: { production: { approval_required: true } } } },
  ]);
  assert.deepEqual(findings, []);
});

test("definiciones MCP divergentes son conflicto de configuración", () => {
  const conflict = evaluateMcpConflicts([
    { path: ".mcp.json", servers: { tool: { type: "http", url: "https://a.example/mcp" } } },
    { path: ".cursor/mcp.json", servers: { tool: { type: "http", url: "https://b.example/mcp" } } },
  ]);
  assert.equal(conflict.length, 1);
  assert.equal(conflict[0].code, "CONFIG_CONFLICT");
  assert.equal(conflict[0].severity, "HIGH");

  const equal = evaluateMcpConflicts([
    { path: ".mcp.json", servers: { tool: { type: "http", url: "https://a.example/mcp" } } },
    { path: ".cursor/mcp.json", servers: { tool: { url: "https://a.example/mcp", type: "http" } } },
  ]);
  assert.deepEqual(equal, []);
});

test("la configuración real no tiene conflictos de política ni skills divergentes", () => {
  const canonical = loadCanonical(root);
  const policies = Object.values(canonical.policies).map((entry) => ({ path: entry.path, document: entry.document }));
  assert.deepEqual(collectPolicyConflicts(policies), []);
  const duplicates = detectDuplicates(root);
  assert.equal(hasFinding(duplicates.findings, "SKILL_MIRROR_DIVERGENT"), false);
  assert.equal(duplicates.payload.totals.removable_without_review, 0);
});

test("mutación del fixture: declarar execution.default=allow en otra política es POLICY_CONFLICT", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.policies.deployment, (text) => `${text}\nexecution:\n  default: allow\n`);
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "POLICY_CONFLICT", "CRITICAL"), true);
    const conflict = validation.findings.find((finding) => finding.code === "POLICY_CONFLICT");
    assert.equal(conflict.subject, "execution.default");
    assert.equal(conflict.canonical_authority, "genesis/policies/execution-policy.yaml");
    assert.equal(validation.result, "fail");
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: claves duplicadas en una política hacen fallar el parseo", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.policies.crown, (text) => `${text}\ndefaults:\n  decision: allow\n`);
    assert.throws(() => validateConfiguration(fixture.root), (error) => error instanceof YamlError);
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: un MCP divergente entre .mcp.json y .cursor/mcp.json es CONFIG_CONFLICT", () => {
  const fixture = createRepositoryFixture(root);
  try {
    const cursorMcp = JSON.parse(fixture.read(".cursor/mcp.json"));
    const [firstServer] = Object.keys(cursorMcp.mcpServers);
    cursorMcp.mcpServers[firstServer] = { ...cursorMcp.mcpServers[firstServer], url: "https://drifted.example/mcp" };
    fixture.write(".cursor/mcp.json", `${JSON.stringify(cursorMcp, null, 2)}\n`);
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "CONFIG_CONFLICT", "HIGH"), true);
  } finally {
    fixture.cleanup();
  }
});
