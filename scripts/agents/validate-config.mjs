#!/usr/bin/env node
// Fase IV (Validación): contratos, políticas, permisos y conflictos CROWN.
// Falla (exit 1) ante hallazgos HIGH/CRITICAL o ante evidencia desactualizada.

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { exists, parseCliArgs, readText, resolveRoot, writeJson } from "./lib/repo.mjs";
import { CANONICAL, loadCanonical, loadYamlDocument, readFederationCodes } from "./lib/canonical.mjs";
import { buildEnvelope, serializeEnvelope } from "./lib/evidence.mjs";
import {
  collectPolicyConflicts,
  createFinding,
  evaluateAgentPermissions,
  evaluateExceptions,
  evaluateMcpConflicts,
  evaluateSkillPermissions,
  extractMcpServers,
  resultFromFindings,
} from "./lib/policy-engine.mjs";
import { assertSupportedSchema, SchemaDefinitionError, validateAgainstSchema } from "./lib/schema.mjs";
import { printFindings, printHeader, printKeyValues, printOutcome } from "./lib/report.mjs";

export const GENERATED_BY = "scripts/agents/validate-config.mjs";
const AUTHORITY = ["genesis/constitution/genesis-protocol-v4.md", "genesis/constitution/architectural-invariants.yaml"];

const REQUIRED_INVARIANTS = ["CROWN-AGENT-001", "CROWN-AGENT-002", "CROWN-AGENT-003", "CROWN-AGENT-004", "CROWN-AGENT-005", "CROWN-MIGRATION-001"];
const REQUIRED_LAYERS = ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7", "L8"];
const REQUIRED_DENY_DEFAULTS = ["execution", "external_network", "filesystem_write", "production_deployment", "credential_access"];
const PERMISSION_HOLDER_KEYS = [
  "reasoning",
  "planning",
  "research",
  "tool-orchestration",
  "filesystem_read",
  "filesystem_write",
  "external_network",
  "production_deployment",
  "credential_access",
  "merge_pull_request",
  "close_issue",
];
const AGENT_PERMISSION_KEYS = ["filesystem_read", "filesystem_write", "external_network", "production_deployment"];
const MIGRATION_STRATEGIES = [
  "extract_common",
  "unify_instructions",
  "centralize_policies",
  "preserve_executables",
  "determine_dependencies",
  "preserve_tests",
  "preserve_ci",
  "preserve_automation",
  "review_deploy_deps",
];
const PROVIDER_OWNERS = ["provider-native", "external-tool", "genesis"];
const SUPPORT_KEYS = ["skills", "hooks", "mcp", "instructions", "plugins"];
const TOOL_KINDS = ["script", "skill", "external"];

function schemaFindings(errors, code, authority, subjectPrefix) {
  return errors.map((error) =>
    createFinding(code, "HIGH", error, {
      subject: `${subjectPrefix} ${error.split(":")[0]}`.slice(0, 300),
      canonical_authority: authority,
      resolution: "REJECT_CONTRACT_VIOLATION",
      requires_human_review: true,
    }),
  );
}

function validateEntries({ entries, schema, schemaAuthority, registryPath, idField = "id" }) {
  const findings = [];
  const seen = new Set();
  if (!Array.isArray(entries) || entries.length === 0) {
    findings.push(
      createFinding("REGISTRY_EMPTY", "HIGH", `El registro ${registryPath} no declara entradas.`, {
        subject: registryPath,
        canonical_authority: schemaAuthority,
        resolution: "REJECT_CONTRACT_VIOLATION",
        requires_human_review: true,
      }),
    );
    return findings;
  }
  entries.forEach((entry, index) => {
    const errors = validateAgainstSchema(schema, entry, { path: `${idField}[${index}]` });
    findings.push(...schemaFindings(errors, "SCHEMA_VIOLATION", registryPath, `${registryPath}[${index}]`));
    const id = entry && typeof entry === "object" ? entry[idField] : undefined;
    if (typeof id === "string") {
      if (seen.has(id)) {
        findings.push(
          createFinding("DUPLICATE_IDENTIFIER", "HIGH", `Identificador duplicado en ${registryPath}: ${id}.`, {
            subject: `${registryPath}.${id}`,
            canonical_authority: registryPath,
            resolution: "REJECT_CONTRACT_VIOLATION",
            requires_human_review: true,
          }),
        );
      }
      seen.add(id);
    }
  });
  return findings;
}

function registryHeaderFindings(document, path) {
  const findings = [];
  const registry = document?.registry;
  if (!registry || registry.governance !== "CROWN" || registry.evidence !== "BookPI" || typeof registry.name !== "string") {
    findings.push(
      createFinding("REGISTRY_HEADER_INVALID", "HIGH", `${path} debe declarar registry.governance=CROWN, registry.evidence=BookPI y registry.name.`, {
        subject: `${path}.registry`,
        canonical_authority: CANONICAL.constitution,
        resolution: "REJECT_CONTRACT_VIOLATION",
        requires_human_review: true,
      }),
    );
  }
  if (document?.schema_version !== "1.0.0") {
    findings.push(
      createFinding("REGISTRY_SCHEMA_VERSION", "HIGH", `${path} debe declarar schema_version "1.0.0".`, {
        subject: `${path}.schema_version`,
        canonical_authority: CANONICAL.constitution,
        resolution: "REJECT_CONTRACT_VIOLATION",
      }),
    );
  }
  return findings;
}

export function validateConfiguration(root) {
  const findings = [];
  const checks = [];
  const canonical = loadCanonical(root);

  for (const [key, entry] of Object.entries(canonical.schemas)) {
    try {
      assertSupportedSchema(entry.schema);
      checks.push({ id: `contract:${key}`, ok: true });
    } catch (error) {
      checks.push({ id: `contract:${key}`, ok: false });
      findings.push(
        createFinding("SCHEMA_DEFINITION_INVALID", "CRITICAL", `${entry.path}: ${error.message}`, {
          subject: entry.path,
          canonical_authority: CANONICAL.constitution,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
    }
  }

  if (!exists(root, CANONICAL.constitution)) {
    findings.push(
      createFinding("CONSTITUTION_MISSING", "CRITICAL", `Falta ${CANONICAL.constitution}.`, {
        subject: CANONICAL.constitution,
        canonical_authority: CANONICAL.agentsMd,
        resolution: "REJECT_CONTRACT_VIOLATION",
        requires_human_review: true,
      }),
    );
  } else if (!readText(root, CANONICAL.constitution).includes("4.0.0")) {
    findings.push(
      createFinding("CONSTITUTION_VERSION_MISMATCH", "HIGH", `${CANONICAL.constitution} no declara la versión 4.0.0.`, {
        subject: CANONICAL.constitution,
        canonical_authority: CANONICAL.constitution,
        resolution: "REJECT_CONTRACT_VIOLATION",
        requires_human_review: true,
      }),
    );
  }

  const invariants = canonical.invariants.document;
  const invariantIds = new Set((invariants.invariants ?? []).map((entry) => entry.id));
  for (const required of REQUIRED_INVARIANTS) {
    if (!invariantIds.has(required)) {
      findings.push(
        createFinding("INVARIANT_MISSING", "CRITICAL", `Falta el invariante ${required} en ${CANONICAL.invariants}.`, {
          subject: `${CANONICAL.invariants}.${required}`,
          canonical_authority: CANONICAL.invariants,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
    }
  }
  for (const invariant of invariants.invariants ?? []) {
    for (const enforcementPath of invariant.enforcement ?? []) {
      if (!exists(root, enforcementPath)) {
        findings.push(
          createFinding("INVARIANT_ENFORCEMENT_MISSING", "HIGH", `${invariant.id} declara ${enforcementPath}, que no existe.`, {
            subject: `${invariant.id}:${enforcementPath}`,
            canonical_authority: CANONICAL.invariants,
            resolution: "REVIEW_INVARIANT_ENFORCEMENT",
            requires_human_review: true,
          }),
        );
      }
    }
  }
  checks.push({ id: "invariants", ok: REQUIRED_INVARIANTS.every((required) => invariantIds.has(required)) });

  const boundaries = canonical.authorityBoundaries.document;
  const layers = new Set((boundaries.layers ?? []).map((entry) => entry.level));
  for (const level of REQUIRED_LAYERS) {
    if (!layers.has(level)) {
      findings.push(
        createFinding("AUTHORITY_LAYER_MISSING", "HIGH", `Falta la capa ${level} en ${CANONICAL.authorityBoundaries}.`, {
          subject: `${CANONICAL.authorityBoundaries}.${level}`,
          canonical_authority: CANONICAL.authorityBoundaries,
          resolution: "REJECT_CONTRACT_VIOLATION",
        }),
      );
    }
  }
  for (const key of REQUIRED_DENY_DEFAULTS) {
    if (boundaries.defaults?.[key] !== "deny") {
      findings.push(
        createFinding("DEFAULT_NOT_DENY", "CRITICAL", `authority-boundaries.yaml debe declarar defaults.${key}=deny.`, {
          subject: `defaults.${key}`,
          canonical_authority: CANONICAL.authorityBoundaries,
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
  }
  for (const key of PERMISSION_HOLDER_KEYS) {
    if (!Array.isArray(boundaries.permission_holders?.[key])) {
      findings.push(
        createFinding("PERMISSION_HOLDER_DOMAIN_MISSING", "HIGH", `authority-boundaries.yaml no declara permission_holders.${key}.`, {
          subject: `permission_holders.${key}`,
          canonical_authority: CANONICAL.authorityBoundaries,
          resolution: "REJECT_CONTRACT_VIOLATION",
        }),
      );
    }
  }

  const federationCodes = readFederationCodes(root);
  if (!federationCodes || federationCodes.length === 0) {
    findings.push(
      createFinding("FEDERATION_REGISTRY_MISSING", "CRITICAL", `No se pudo leer ${CANONICAL.federationRegistry}.`, {
        subject: CANONICAL.federationRegistry,
        canonical_authority: CANONICAL.federationModel,
        resolution: "REJECT_CONTRACT_VIOLATION",
        requires_human_review: true,
      }),
    );
  }
  const federationSchema = canonical.schemas.federation.schema;
  findings.push(...schemaFindings(validateAgainstSchema(federationSchema, canonical.federationModel.document, { path: "$" }), "SCHEMA_VIOLATION", CANONICAL.federationModel, CANONICAL.federationModel));
  if (federationCodes) {
    const codes = new Set(federationCodes.map((entry) => entry.code));
    for (const [role, code] of Object.entries(canonical.federationModel.document.rules?.authority_federations ?? {})) {
      if (!codes.has(code)) {
        findings.push(
          createFinding("FEDERATION_UNKNOWN", "HIGH", `authority_federations.${role} referencia ${code}, ausente en ${CANONICAL.federationRegistry}.`, {
            subject: `authority_federations.${role}`,
            canonical_authority: CANONICAL.federationModel,
            resolution: "REJECT_CONTRACT_VIOLATION",
            requires_human_review: true,
          }),
        );
      }
    }
  }

  for (const [key, entry] of Object.entries(canonical.policies)) {
    const document = entry.document;
    if (document.authority !== CANONICAL.constitution) {
      findings.push(
        createFinding("POLICY_AUTHORITY_INVALID", "HIGH", `${entry.path} debe declarar authority=${CANONICAL.constitution}.`, {
          subject: `${entry.path}.authority`,
          canonical_authority: CANONICAL.constitution,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
    }
    if (document.status !== "spec" || typeof document.policy_id !== "string" || typeof document.version !== "string") {
      findings.push(
        createFinding("POLICY_HEADER_INVALID", "HIGH", `${entry.path} debe declarar status=spec, policy_id y version.`, {
          subject: entry.path,
          canonical_authority: CANONICAL.constitution,
          resolution: "REJECT_CONTRACT_VIOLATION",
        }),
      );
    } else if (!entry.path.endsWith(`/${document.policy_id}.yaml`)) {
      findings.push(
        createFinding("POLICY_ID_FILENAME_MISMATCH", "MEDIUM", `${entry.path} declara policy_id ${document.policy_id} y el nombre de archivo no coincide.`, {
          subject: entry.path,
          canonical_authority: CANONICAL.constitution,
          resolution: "REVIEW_POLICY_HEADER",
        }),
      );
    }
  }

  const agentsDocument = canonical.registries.agents.document;
  const capabilitiesDocument = loadYamlDocument(root, ".agents/registry/capabilities.yaml");
  const skillsDocument = canonical.registries.skills.document;
  const toolsDocument = canonical.registries.tools.document;
  const providersDocument = canonical.registries.providers.document;
  const matrixDocument = canonical.compatibility.matrix.document;
  const exceptionsDocument = canonical.compatibility.exceptions.document;

  findings.push(...registryHeaderFindings(agentsDocument, CANONICAL.registry.agents));
  findings.push(...registryHeaderFindings(capabilitiesDocument, ".agents/registry/capabilities.yaml"));
  findings.push(...registryHeaderFindings(skillsDocument, CANONICAL.registry.skills));
  findings.push(...registryHeaderFindings(toolsDocument, CANONICAL.registry.tools));
  findings.push(...registryHeaderFindings(providersDocument, CANONICAL.registry.providers));

  for (const key of REQUIRED_DENY_DEFAULTS) {
    if (agentsDocument.defaults?.[key] !== "deny") {
      findings.push(
        createFinding("REGISTRY_DEFAULT_NOT_DENY", "HIGH", `agents.yaml debe declarar defaults.${key}=deny.`, {
          subject: `agents.yaml.defaults.${key}`,
          canonical_authority: CANONICAL.registry.agents,
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
  }

  const capabilityFindings = validateEntries({
    entries: capabilitiesDocument.capabilities,
    schema: canonical.schemas.capability.schema,
    schemaAuthority: CANONICAL.contracts.capability,
    registryPath: ".agents/registry/capabilities.yaml",
  });
  findings.push(...capabilityFindings);
  const capabilitiesById = new Map((capabilitiesDocument.capabilities ?? []).map((entry) => [entry.id, entry]));

  const agentFindings = validateEntries({
    entries: agentsDocument.agents,
    schema: canonical.schemas.agent.schema,
    schemaAuthority: CANONICAL.contracts.agent,
    registryPath: CANONICAL.registry.agents,
  });
  findings.push(...agentFindings);
  const knownFederationCodes = new Set((federationCodes ?? []).map((entry) => entry.code));
  for (const agent of agentsDocument.agents ?? []) {
    if (!knownFederationCodes.has(agent.federation)) {
      findings.push(
        createFinding("FEDERATION_UNKNOWN", "HIGH", `El agente ${agent.id} declara federación ${agent.federation}, ausente en ${CANONICAL.federationRegistry}.`, {
          subject: `agents.${agent.id}.federation`,
          canonical_authority: CANONICAL.federationModel,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
    }
    if (agent.profile && !exists(root, agent.profile)) {
      findings.push(
        createFinding("MISSING_AGENT_PROFILE", "HIGH", `El agente ${agent.id} referencia un perfil inexistente: ${agent.profile}.`, {
          subject: agent.profile,
          canonical_authority: CANONICAL.registry.agents,
          resolution: "REVIEW_AGENT_PROFILE",
          requires_human_review: true,
        }),
      );
    }
    if (agent.governance?.policy && !Object.values(CANONICAL.policies).includes(agent.governance.policy)) {
      findings.push(
        createFinding("POLICY_REFERENCE_INVALID", "HIGH", `El agente ${agent.id} referencia ${agent.governance.policy}, fuera de genesis/policies/.`, {
          subject: `agents.${agent.id}.governance.policy`,
          canonical_authority: CANONICAL.registry.agents,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
    }
  }

  const skillFindings = validateEntries({
    entries: skillsDocument.skills,
    schema: canonical.schemas.skill.schema,
    schemaAuthority: CANONICAL.contracts.skill,
    registryPath: CANONICAL.registry.skills,
  });
  findings.push(...skillFindings);
  const skillIds = new Set((skillsDocument.skills ?? []).map((entry) => entry.id));
  for (const skill of skillsDocument.skills ?? []) {
    for (const dependency of skill.dependencies ?? []) {
      if (!skillIds.has(dependency)) {
        findings.push(
          createFinding("DANGLING_SKILL_DEPENDENCY", "MEDIUM", `El skill ${skill.id} referencia ${dependency}, ausente del registro de skills.`, {
            subject: `skills.${skill.id}.dependencies`,
            canonical_authority: CANONICAL.registry.skills,
            resolution: "REVIEW_SKILL_DEPENDENCY",
          }),
        );
      }
    }
  }

  const providerIds = new Set();
  for (const provider of providersDocument.providers ?? []) {
    const subject = `providers.${provider.id}`;
    if (!/^[a-z][a-z0-9-]*$/u.test(String(provider.id ?? ""))) {
      findings.push(createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: id inválido.`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    if (providerIds.has(provider.id)) {
      findings.push(createFinding("DUPLICATE_IDENTIFIER", "HIGH", `Proveedor duplicado: ${provider.id}.`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    providerIds.add(provider.id);
    if (!MIGRATION_STRATEGIES.includes(provider.migration_strategy)) {
      findings.push(createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: migration_strategy desconocida (${provider.migration_strategy}).`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    if (!PROVIDER_OWNERS.includes(provider.owner)) {
      findings.push(createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: owner desconocido (${provider.owner}).`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    if (provider.mutable_in_phase_v !== false) {
      findings.push(
        createFinding("MIGRATION_MUTABILITY_DECLARED", "CRITICAL", `${subject}: mutable_in_phase_v debe ser false; la fase V no está aprobada (CROWN-MIGRATION-001).`, {
          subject,
          canonical_authority: CANONICAL.constitution,
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
    for (const [supportKey, supportValue] of Object.entries(provider.supports ?? {})) {
      if (!SUPPORT_KEYS.includes(supportKey) || typeof supportValue !== "boolean") {
        findings.push(createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: supports.${supportKey} no es una capacidad booleana conocida.`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
      }
    }
    for (const configPath of provider.config_paths ?? []) {
      if (!exists(root, configPath)) {
        findings.push(
          createFinding("DANGLING_REFERENCE", "HIGH", `${subject} declara config_paths ${configPath}, que no existe.`, {
            subject: configPath,
            canonical_authority: CANONICAL.registry.providers,
            resolution: "REVIEW_PROVIDER_CONFIGURATION",
            requires_human_review: true,
          }),
        );
      }
    }
    const adapter = provider.adapter ?? {};
    if (adapter.enabled === true) {
      if (typeof adapter.directory !== "string" || !adapter.directory.startsWith(`${CANONICAL.adaptersRoot}/`)) {
        findings.push(
          createFinding("ADAPTER_BOUNDARY_INVALID", "HIGH", `${subject}: el adaptador debe vivir bajo ${CANONICAL.adaptersRoot}/ (recibido: ${adapter.directory}).`, {
            subject: `${subject}.adapter.directory`,
            canonical_authority: CANONICAL.constitution,
            resolution: "REJECT_CONTRACT_VIOLATION",
            requires_human_review: true,
          }),
        );
      }
      if (!Array.isArray(adapter.generated_files) || !adapter.generated_files.includes("adapter.json")) {
        findings.push(
          createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: adapter.generated_files debe incluir adapter.json.`, {
            subject: `${subject}.adapter.generated_files`,
            canonical_authority: CANONICAL.registry.providers,
            resolution: "REJECT_CONTRACT_VIOLATION",
          }),
        );
      }
    } else if (adapter.enabled === false) {
      if (typeof adapter.reason !== "string" || adapter.reason.trim() === "") {
        findings.push(createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: adapter deshabilitado requiere reason.`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
      }
    } else {
      findings.push(createFinding("PROVIDER_SCHEMA_INVALID", "HIGH", `${subject}: adapter.enabled debe ser booleano.`, { subject, canonical_authority: CANONICAL.registry.providers, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
  }

  for (const sharedPath of providersDocument.shared_config_paths ?? []) {
    if (!exists(root, sharedPath)) {
      findings.push(
        createFinding("DANGLING_REFERENCE", "HIGH", `providers.yaml declara shared_config_paths ${sharedPath}, que no existe.`, {
          subject: sharedPath,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REVIEW_PROVIDER_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
  }

  const matrixProviders = new Set();
  for (const entry of matrixDocument.providers ?? []) {
    matrixProviders.add(entry.provider);
    if (!providerIds.has(entry.provider)) {
      findings.push(
        createFinding("MATRIX_PROVIDER_UNKNOWN", "HIGH", `matrix.yaml declara el proveedor ${entry.provider}, ausente en providers.yaml.`, {
          subject: `matrix.${entry.provider}`,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REJECT_CONTRACT_VIOLATION",
        }),
      );
    }
    const provider = (providersDocument.providers ?? []).find((candidate) => candidate.id === entry.provider);
    const expectedAdapter = provider?.adapter?.enabled === true ? provider.adapter.directory : null;
    if ((entry.adapter ?? null) !== expectedAdapter) {
      findings.push(
        createFinding("MATRIX_ADAPTER_MISMATCH", "HIGH", `matrix.yaml ${entry.provider}.adapter=${entry.adapter} no coincide con providers.yaml (${expectedAdapter}).`, {
          subject: `matrix.${entry.provider}.adapter`,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
    if (!["generated", "not_applicable"].includes(entry.adapter_status)) {
      findings.push(
        createFinding("MATRIX_SCHEMA_INVALID", "MEDIUM", `matrix.yaml ${entry.provider}.adapter_status inválido: ${entry.adapter_status}.`, {
          subject: `matrix.${entry.provider}.adapter_status`,
          canonical_authority: CANONICAL.compatibility.matrix,
          resolution: "REVIEW_COMPATIBILITY_MATRIX",
        }),
      );
    }
    if (entry.consumer_config && !exists(root, entry.consumer_config)) {
      findings.push(
        createFinding("DANGLING_REFERENCE", "HIGH", `matrix.yaml ${entry.provider}.consumer_config no existe: ${entry.consumer_config}.`, {
          subject: entry.consumer_config,
          canonical_authority: CANONICAL.compatibility.matrix,
          resolution: "REVIEW_COMPATIBILITY_MATRIX",
          requires_human_review: true,
        }),
      );
    }
  }
  for (const providerId of providerIds) {
    if (!matrixProviders.has(providerId)) {
      findings.push(
        createFinding("MATRIX_PROVIDER_MISSING", "MEDIUM", `El proveedor ${providerId} no aparece en matrix.yaml.`, {
          subject: `matrix.${providerId}`,
          canonical_authority: CANONICAL.compatibility.matrix,
          resolution: "REVIEW_COMPATIBILITY_MATRIX",
        }),
      );
    }
  }

  const exceptionIds = new Set();
  for (const exception of exceptionsDocument.exceptions ?? []) {
    if (exceptionIds.has(exception.id)) {
      findings.push(createFinding("DUPLICATE_IDENTIFIER", "HIGH", `Excepción duplicada: ${exception.id}.`, { subject: `exceptions.${exception.id}`, canonical_authority: CANONICAL.compatibility.exceptions, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    exceptionIds.add(exception.id);
    if (!providerIds.has(exception.provider)) {
      findings.push(
        createFinding("EXCEPTION_PROVIDER_UNKNOWN", "HIGH", `La excepción ${exception.id} referencia el proveedor ${exception.provider}, ausente en providers.yaml.`, {
          subject: `exceptions.${exception.id}.provider`,
          canonical_authority: CANONICAL.registry.providers,
          resolution: "REJECT_CONTRACT_VIOLATION",
        }),
      );
    }
    if (!exists(root, exception.subject)) {
      findings.push(
        createFinding("MISSING_EXCEPTION_SUBJECT", "HIGH", `La excepción ${exception.id} protege ${exception.subject}, que no existe.`, {
          subject: `exceptions.${exception.id}.subject`,
          canonical_authority: CANONICAL.compatibility.exceptions,
          resolution: "REVIEW_COMPATIBILITY_EXCEPTION",
        }),
      );
    }
    if (exception.reversible !== true) {
      findings.push(
        createFinding("EXCEPTION_IRREVERSIBLE", "HIGH", `La excepción ${exception.id} debe declarar reversible=true (CROWN-AGENT-005).`, {
          subject: `exceptions.${exception.id}.reversible`,
          canonical_authority: CANONICAL.compatibility.exceptions,
          resolution: "REJECT_CONTRACT_VIOLATION",
          requires_human_review: true,
        }),
      );
    }
  }

  for (const tool of toolsDocument.tools ?? []) {
    const subject = `tools.${tool.id}`;
    if (!/^[a-z][a-z0-9-]*$/u.test(String(tool.id ?? ""))) {
      findings.push(createFinding("TOOL_SCHEMA_INVALID", "HIGH", `${subject}: id inválido.`, { subject, canonical_authority: CANONICAL.registry.tools, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    if (!TOOL_KINDS.includes(tool.kind)) {
      findings.push(createFinding("TOOL_SCHEMA_INVALID", "HIGH", `${subject}: kind inválido (${tool.kind}).`, { subject, canonical_authority: CANONICAL.registry.tools, resolution: "REJECT_CONTRACT_VIOLATION" }));
    }
    for (const field of ["entry", "purpose"]) {
      if (typeof tool[field] !== "string" || tool[field].trim() === "") {
        findings.push(createFinding("TOOL_SCHEMA_INVALID", "HIGH", `${subject}: falta ${field}.`, { subject, canonical_authority: CANONICAL.registry.tools, resolution: "REJECT_CONTRACT_VIOLATION" }));
      }
    }
    for (const field of ["approval_required", "requires_network"]) {
      if (typeof tool[field] !== "boolean") {
        findings.push(createFinding("TOOL_SCHEMA_INVALID", "HIGH", `${subject}: ${field} debe ser booleano.`, { subject, canonical_authority: CANONICAL.registry.tools, resolution: "REJECT_CONTRACT_VIOLATION" }));
      }
    }
    if ((tool.kind === "script" || tool.kind === "skill") && typeof tool.entry === "string" && !exists(root, tool.entry)) {
      findings.push(
        createFinding("DANGLING_REFERENCE", "HIGH", `${subject} declara ${tool.entry}, que no existe.`, {
          subject: tool.entry,
          canonical_authority: CANONICAL.registry.tools,
          resolution: "REVIEW_TOOL_REGISTRY",
          requires_human_review: true,
        }),
      );
    }
    if (tool.kind === "skill" && typeof tool.entry === "string" && !tool.entry.startsWith(`${CANONICAL.skillsRoot}/`)) {
      findings.push(
        createFinding("TOOL_SCHEMA_INVALID", "MEDIUM", `${subject}: un skill debe declarar entry bajo ${CANONICAL.skillsRoot}/.`, {
          subject,
          canonical_authority: CANONICAL.registry.tools,
          resolution: "REVIEW_TOOL_REGISTRY",
        }),
      );
    }
  }

  findings.push(
    ...collectPolicyConflicts(Object.entries(canonical.policies).map(([, entry]) => ({ path: entry.path, document: entry.document }))),
  );
  findings.push(
    ...evaluateAgentPermissions({
      agents: agentsDocument.agents ?? [],
      capabilitiesById,
      crownPolicy: canonical.policies.crown.document,
      boundaries,
    }),
  );
  findings.push(...evaluateSkillPermissions({ skills: skillsDocument.skills ?? [], installationPolicy: canonical.policies.installation.document }));
  findings.push(...evaluateExceptions({ exceptions: exceptionsDocument.exceptions ?? [], crownPolicy: canonical.policies.crown.document }));

  const mcpDocuments = [];
  for (const mcpPath of [".mcp.json", ".cursor/mcp.json"]) {
    if (!exists(root, mcpPath)) continue;
    try {
      const servers = extractMcpServers(JSON.parse(readText(root, mcpPath)));
      if (servers) mcpDocuments.push({ path: mcpPath, servers });
    } catch {
      findings.push(
        createFinding("CONFIG_UNREADABLE", "HIGH", `No se pudo interpretar ${mcpPath}.`, {
          subject: mcpPath,
          canonical_authority: ".mcp.json",
          resolution: "REVIEW_CONFIGURATION",
          requires_human_review: true,
        }),
      );
    }
  }
  findings.push(...evaluateMcpConflicts(mcpDocuments));

  const payload = {
    counts: {
      invariants: (invariants.invariants ?? []).length,
      policies: Object.keys(canonical.policies).length,
      contracts: Object.keys(canonical.schemas).length,
      agents: (agentsDocument.agents ?? []).length,
      capabilities: (capabilitiesDocument.capabilities ?? []).length,
      skills: (skillsDocument.skills ?? []).length,
      tools: (toolsDocument.tools ?? []).length,
      providers: (providersDocument.providers ?? []).length,
      exceptions: (exceptionsDocument.exceptions ?? []).length,
    },
    checks,
    federation_registry: { path: CANONICAL.federationRegistry, codes: (federationCodes ?? []).map((entry) => entry.code) },
  };

  const evidence = buildEnvelope({
    kind: "constitutional_validation",
    generatedBy: GENERATED_BY,
    authority: AUTHORITY,
    payload,
    findings,
  });

  return { payload, evidence, findings, result: resultFromFindings(findings) };
}

async function main() {
  const options = parseCliArgs();
  const root = resolveRoot(options);
  const validation = validateConfiguration(root);
  const serialized = serializeEnvelope(validation.evidence);

  if (options.check) {
    const stale = !exists(root, CANONICAL.evidence.validation) || readText(root, CANONICAL.evidence.validation) !== serialized;
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: validation.result, stale, counts: validation.payload.counts, findings: validation.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · validate-config --check");
      printKeyValues(Object.entries(validation.payload.counts));
      printKeyValues([["evidencia de validación", stale ? "DESACTUALIZADA" : "actualizada"]]);
      printFindings(validation.findings);
      printOutcome(validation.result, { stale });
    }
    process.exitCode = validation.result === "fail" || stale ? 1 : 0;
    return;
  }

  if (options.write) {
    writeJson(root, CANONICAL.evidence.validation, validation.evidence);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ result: validation.result, written: CANONICAL.evidence.validation, findings: validation.findings }, null, 2)}\n`);
    } else {
      printHeader("TAMV Genesis v4 · validate-config --write");
      printKeyValues(Object.entries(validation.payload.counts));
      printFindings(validation.findings);
      printOutcome(validation.result, { wrote: CANONICAL.evidence.validation });
    }
    process.exitCode = validation.result === "fail" ? 1 : 0;
    return;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify({ result: validation.result, payload: validation.payload, findings: validation.findings }, null, 2)}\n`);
    process.exitCode = validation.result === "fail" ? 1 : 0;
    return;
  }
  printHeader("TAMV Genesis v4 · validate-config");
  printKeyValues(Object.entries(validation.payload.counts));
  printFindings(validation.findings);
  printOutcome(validation.result);
  process.exitCode = validation.result === "fail" ? 1 : 0;
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) {
  main().catch((error) => {
    process.stderr.write(`${error.stack ?? error.message}\n`);
    process.exitCode = 1;
  });
}
