import test from "node:test";
import assert from "node:assert/strict";
import { findRepoRoot } from "../scripts/agents/lib/repo.mjs";
import { CANONICAL, loadCanonical } from "../scripts/agents/lib/canonical.mjs";
import { evaluateAgentPermissions, evaluateExceptions, evaluateSkillPermissions } from "../scripts/agents/lib/policy-engine.mjs";
import { validateConfiguration } from "../scripts/agents/validate-config.mjs";
import { createRepositoryFixture, hasFinding } from "./agent-governance-fixtures.mjs";

const root = findRepoRoot();

const crownPolicy = {
  capability_domains: {
    reasoning: "allow",
    planning: "allow",
    research: "allow",
    "tool-orchestration": "allow",
    filesystem_read: "allow",
    filesystem_write: "allow",
    external_network: "deny",
    production_deployment: "deny",
    credential_access: "deny",
    merge_pull_request: "deny",
    close_issue: "deny",
  },
};

const boundaries = {
  permission_holders: {
    reasoning: ["agent-a"],
    planning: ["agent-a"],
    research: ["agent-a"],
    "tool-orchestration": ["agent-a"],
    filesystem_read: ["agent-a"],
    filesystem_write: ["agent-a"],
    external_network: [],
    production_deployment: [],
    credential_access: [],
    merge_pull_request: [],
    close_issue: [],
  },
};

const capabilities = new Map([
  ["reasoning", { id: "reasoning", requires_permission: "reasoning" }],
  ["repository-mutation", { id: "repository-mutation", requires_permission: "filesystem_write" }],
  ["evidence-verification", { id: "evidence-verification", requires_permission: null }],
]);

function agent(overrides = {}) {
  return {
    id: "agent-a",
    status: "declared",
    capabilities: ["reasoning"],
    permissions: { filesystem_read: true, filesystem_write: false, external_network: false, production_deployment: false },
    evidence: { enabled: true },
    ...overrides,
  };
}

test("CROWN-AGENT-001: declarar un permiso denegado por política es escalada de privilegios", () => {
  const findings = evaluateAgentPermissions({
    agents: [agent({ permissions: { filesystem_read: true, filesystem_write: false, external_network: true, production_deployment: false } })],
    capabilitiesById: capabilities,
    crownPolicy,
    boundaries,
  });
  assert.equal(hasFinding(findings, "PERMISSION_ESCALATION", "CRITICAL"), true);
  assert.equal(findings[0].resolution, "REJECT_CONFLICTING_CONFIGURATION");
  assert.equal(findings[0].requires_human_review, true);
});

test("CROWN-AGENT-001: un dominio permitido exige estar en permission_holders", () => {
  const findings = evaluateAgentPermissions({
    agents: [agent({ permissions: { filesystem_read: true, filesystem_write: true, external_network: false, production_deployment: false } })],
    capabilitiesById: capabilities,
    crownPolicy,
    boundaries: { permission_holders: { ...boundaries.permission_holders, filesystem_write: [] } },
  });
  assert.equal(findings.length, 1);
  assert.equal(findings[0].code, "PERMISSION_ESCALATION");
  assert.equal(findings[0].canonical_authority, "genesis/constitution/authority-boundaries.yaml");
});

test("un permiso permitido y en permission_holders no genera hallazgos", () => {
  const findings = evaluateAgentPermissions({
    agents: [agent({ capabilities: ["reasoning", "repository-mutation"], permissions: { filesystem_read: true, filesystem_write: true, external_network: false, production_deployment: false } })],
    capabilitiesById: capabilities,
    crownPolicy,
    boundaries,
  });
  assert.deepEqual(findings, []);
});

test("declarar una capacidad cuyo permiso requerido está en false es UNAUTHORIZED_CAPABILITY", () => {
  const findings = evaluateAgentPermissions({
    agents: [agent({ capabilities: ["reasoning", "repository-mutation"] })],
    capabilitiesById: capabilities,
    crownPolicy,
    boundaries,
  });
  assert.equal(hasFinding(findings, "UNAUTHORIZED_CAPABILITY", "HIGH"), true);
});

test("declarar una capacidad ausente del catálogo es UNKNOWN_CAPABILITY", () => {
  const findings = evaluateAgentPermissions({
    agents: [agent({ capabilities: ["reasoning", "capacidad-inventada"] })],
    capabilitiesById: capabilities,
    crownPolicy,
    boundaries,
  });
  assert.equal(hasFinding(findings, "UNKNOWN_CAPABILITY", "HIGH"), true);
});

test("un agente validado/activo sin evidencia habilitada es rechazado", () => {
  const findings = evaluateAgentPermissions({
    agents: [agent({ status: "validated", evidence: { enabled: false } })],
    capabilitiesById: capabilities,
    crownPolicy,
    boundaries,
  });
  assert.equal(hasFinding(findings, "EVIDENCE_REQUIRED", "HIGH"), true);
});

test("CROWN-AGENT-001: instalar skills no concede permisos y un permiso no autorizado se rechaza", () => {
  const installationPolicy = {
    skills: {
      installs_do_not_grant_permissions: true,
      allowed_required_permissions: ["bash:git"],
      denied_required_permissions: ["bash:rm", "filesystem_write"],
    },
  };
  const findings = evaluateSkillPermissions({
    skills: [
      { id: "ok-skill", required_permissions: ["bash:git"], validation_status: "declared" },
      { id: "danger-skill", required_permissions: ["bash:rm"], validation_status: "declared" },
      { id: "unlisted-skill", required_permissions: ["bash:curl"], validation_status: "declared" },
    ],
    installationPolicy,
  });
  assert.equal(findings.filter((finding) => finding.code === "UNAUTHORIZED_CAPABILITY" && finding.severity === "CRITICAL").length, 1);
  assert.equal(findings.filter((finding) => finding.code === "UNAUTHORIZED_CAPABILITY" && finding.severity === "HIGH").length, 1);
  assert.equal(findings.some((finding) => finding.subject === "skills.ok-skill.required_permissions"), false);

  const relaxed = evaluateSkillPermissions({
    skills: [],
    installationPolicy: { skills: { ...installationPolicy.skills, installs_do_not_grant_permissions: false } },
  });
  assert.equal(hasFinding(relaxed, "CONSTITUTIONAL_CONFIGURATION_INVALID", "CRITICAL"), true);
});

test("una excepción no puede conceder permisos denegados por CROWN", () => {
  const findings = evaluateExceptions({
    exceptions: [
      { id: "EXC-OK", grants: [] },
      { id: "EXC-BAD", grants: ["production_deployment"] },
      { id: "EXC-UNKNOWN", grants: ["superuser"] },
    ],
    crownPolicy,
  });
  assert.equal(hasFinding(findings, "PERMISSION_ESCALATION", "CRITICAL"), true);
  assert.equal(hasFinding(findings, "EXCEPTION_SCHEMA_INVALID", "HIGH"), true);
});

test("CROWN-AGENT-003: proponer no equivale a ejecutar", () => {
  const canonical = loadCanonical(root);
  const boundariesDocument = canonical.authorityBoundaries.document;
  const executionDocument = canonical.policies.execution.document;
  for (const operation of ["policy_change", "adapter_switch", "production_deployment", "legacy_config_removal"]) {
    assert.ok(boundariesDocument.agent_may_propose_but_not_execute.includes(operation), `${operation} debe ser proponible, no ejecutable`);
  }
  for (const operation of ["auto_merge", "auto_deploy", "security_check_bypass"]) {
    assert.ok(executionDocument.forbidden_operations.includes(operation), `${operation} debe estar prohibido`);
  }
  assert.equal(executionDocument.subagent.inherit_permissions, false);
  assert.equal(executionDocument.execution.default, "deny");
});

test("mutación del fixture: activar external_network en un agente falla la validación", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.registry.agents, (text) => text.replace("external_network: false", "external_network: true"));
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "PERMISSION_ESCALATION", "CRITICAL"), true);
    assert.equal(validation.result, "fail");
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: retirar un holder de permission_holders falla la validación", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.authorityBoundaries, (text) => text.replace("  filesystem_write:\n    - tamv-genesis", "  filesystem_write: []"));
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "PERMISSION_ESCALATION", "CRITICAL"), true);
    assert.equal(validation.result, "fail");
  } finally {
    fixture.cleanup();
  }
});

test("mutación del fixture: una excepción con grants denegados falla la validación", () => {
  const fixture = createRepositoryFixture(root);
  try {
    fixture.edit(CANONICAL.compatibility.exceptions, (text) => text.replace("    grants: []", "    grants:\n      - production_deployment"));
    const validation = validateConfiguration(fixture.root);
    assert.equal(hasFinding(validation.findings, "PERMISSION_ESCALATION", "CRITICAL"), true);
  } finally {
    fixture.cleanup();
  }
});
