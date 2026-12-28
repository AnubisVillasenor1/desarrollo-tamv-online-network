// CROWN conflict and drift engine.
// Never resolves a critical conflict by choosing the most permissive value:
// every conflict is reported as a finding with explicit resolution.

const POLICY_META_KEYS = new Set(["schema_version", "policy_id", "version", "authority", "status"]);
const ALLOWED_PERMISSION_DOMAINS = [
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

export function createFinding(code, severity, detail, extra = {}) {
  const finding = { code, severity, detail };
  for (const key of ["subject", "canonical_authority", "resolution", "requires_human_review"]) {
    if (extra[key] !== undefined) finding[key] = extra[key];
  }
  return finding;
}

export function summarizeFindings(findings) {
  const summary = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
  for (const entry of findings) summary[entry.severity] = (summary[entry.severity] ?? 0) + 1;
  return summary;
}

export function resultFromFindings(findings) {
  const summary = summarizeFindings(findings);
  if (summary.CRITICAL > 0 || summary.HIGH > 0) return "fail";
  if (summary.LOW > 0 || summary.MEDIUM > 0) return "findings";
  return "pass";
}

export function flattenPolicy(document) {
  const leaves = new Map();
  const walk = (value, prefix) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      leaves.set(prefix, value);
      return;
    }
    const keys = Object.keys(value);
    if (keys.length === 0) return;
    for (const key of keys) walk(value[key], prefix === "" ? key : `${prefix}.${key}`);
  };
  for (const [key, value] of Object.entries(document ?? {})) {
    if (prefixIsMeta(key)) continue;
    walk(value, key);
  }
  return leaves;
}

function prefixIsMeta(key) {
  return POLICY_META_KEYS.has(key);
}

function stableValue(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return JSON.stringify(value.map(stableValue));
  return JSON.stringify(Object.fromEntries(Object.keys(value).sort().map((key) => [key, JSON.parse(stableValue(value[key]))])));
}

function policyAuthorityFor(domainKey, conflictingPaths) {
  const prefix = domainKey.split(".")[0];
  const candidate = `genesis/policies/${prefix}-policy.yaml`;
  if (conflictingPaths.includes(candidate)) return candidate;
  return "genesis/constitution/authority-boundaries.yaml";
}

export function collectPolicyConflicts(policyEntries) {
  const findings = [];
  const registry = new Map();
  for (const entry of policyEntries) {
    const leaves = flattenPolicy(entry.document);
    for (const [key, value] of leaves) {
      if (!registry.has(key)) registry.set(key, []);
      registry.get(key).push({ path: entry.path, value });
    }
  }
  for (const [key, occurrences] of [...registry.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    const distinct = new Set(occurrences.map((occurrence) => stableValue(occurrence.value)));
    if (distinct.size <= 1) continue;
    const paths = [...new Set(occurrences.map((occurrence) => occurrence.path))].sort();
    const values = occurrences.map((occurrence) => `${occurrence.path}=${stableValue(occurrence.value)}`).join(" vs ");
    findings.push(
      createFinding(
        "POLICY_CONFLICT",
        "CRITICAL",
        `Dominio policy ${key} declarado con valores incompatibles: ${values}.`,
        {
          subject: key,
          canonical_authority: policyAuthorityFor(key, paths),
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        },
      ),
    );
  }
  return findings;
}

export function evaluateAgentPermissions({ agents, capabilitiesById, crownPolicy, boundaries }) {
  const findings = [];
  const domains = crownPolicy?.capability_domains ?? {};
  const holders = boundaries?.permission_holders ?? {};
  for (const agent of agents) {
    for (const permission of AGENT_PERMISSION_KEYS) {
      if (agent.permissions?.[permission] !== true) continue;
      if (domains[permission] !== "allow") {
        findings.push(
          createFinding(
            "PERMISSION_ESCALATION",
            "CRITICAL",
            `El agente ${agent.id} declara ${permission}=true, pero crown-policy.yaml no permite conceder ese dominio.`,
            {
              subject: `agents.${agent.id}.permissions.${permission}`,
              canonical_authority: "genesis/policies/crown-policy.yaml",
              resolution: "REJECT_CONFLICTING_CONFIGURATION",
              requires_human_review: true,
            },
          ),
        );
        continue;
      }
      if (!(holders[permission] ?? []).includes(agent.id)) {
        findings.push(
          createFinding(
            "PERMISSION_ESCALATION",
            "CRITICAL",
            `El agente ${agent.id} declara ${permission}=true sin estar en permission_holders de authority-boundaries.yaml (CROWN-AGENT-001).`,
            {
              subject: `agents.${agent.id}.permissions.${permission}`,
              canonical_authority: "genesis/constitution/authority-boundaries.yaml",
              resolution: "REJECT_CONFLICTING_CONFIGURATION",
              requires_human_review: true,
            },
          ),
        );
      }
    }
    for (const capabilityId of agent.capabilities ?? []) {
      const capability = capabilitiesById.get(capabilityId);
      if (!capability) {
        findings.push(
          createFinding("UNKNOWN_CAPABILITY", "HIGH", `El agente ${agent.id} declara la capacidad ${capabilityId}, ausente en capabilities.yaml.`, {
            subject: `agents.${agent.id}.capabilities.${capabilityId}`,
            canonical_authority: ".agents/registry/capabilities.yaml",
            resolution: "REJECT_UNKNOWN_CAPABILITY",
            requires_human_review: true,
          }),
        );
        continue;
      }
      const required = capability.requires_permission;
      if (required === null || required === undefined) continue;
      if (AGENT_PERMISSION_KEYS.includes(required)) {
        if (agent.permissions?.[required] !== true) {
          findings.push(
            createFinding(
              "UNAUTHORIZED_CAPABILITY",
              "HIGH",
              `El agente ${agent.id} declara la capacidad ${capabilityId}, que exige ${required}=true.`,
              {
                subject: `agents.${agent.id}.capabilities.${capabilityId}`,
                canonical_authority: ".agents/registry/capabilities.yaml",
                resolution: "REJECT_CONFLICTING_CONFIGURATION",
                requires_human_review: true,
              },
            ),
          );
        }
        continue;
      }
      if (!(holders[required] ?? []).includes(agent.id)) {
        findings.push(
          createFinding(
            "UNAUTHORIZED_CAPABILITY",
            "HIGH",
            `El agente ${agent.id} declara la capacidad ${capabilityId}, que requiere el dominio ${required} sin estar en permission_holders.`,
            {
              subject: `agents.${agent.id}.capabilities.${capabilityId}`,
              canonical_authority: "genesis/constitution/authority-boundaries.yaml",
              resolution: "REJECT_CONFLICTING_CONFIGURATION",
              requires_human_review: true,
            },
          ),
        );
      }
    }
    if (["validated", "active"].includes(agent.status) && agent.evidence?.enabled !== true) {
      findings.push(
        createFinding("EVIDENCE_REQUIRED", "HIGH", `El agente ${agent.id} declara status ${agent.status} sin evidencia habilitada.`, {
          subject: `agents.${agent.id}.status`,
          canonical_authority: "genesis/constitution/architectural-invariants.yaml",
          resolution: "REJECT_UNVERIFIED_STATUS",
          requires_human_review: true,
        }),
      );
    }
  }
  return findings;
}

export function evaluateSkillPermissions({ skills, installationPolicy }) {
  const findings = [];
  const allowed = installationPolicy?.skills?.allowed_required_permissions ?? [];
  const denied = installationPolicy?.skills?.denied_required_permissions ?? [];
  if (installationPolicy?.skills?.installs_do_not_grant_permissions !== true) {
    findings.push(
      createFinding(
        "CONSTITUTIONAL_CONFIGURATION_INVALID",
        "CRITICAL",
        "installation-policy.yaml debe declarar installs_do_not_grant_permissions=true (CROWN-AGENT-001).",
        {
          subject: "skills.installs_do_not_grant_permissions",
          canonical_authority: "genesis/policies/installation-policy.yaml",
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        },
      ),
    );
  }
  for (const skill of skills) {
    for (const permission of skill.required_permissions ?? []) {
      if (denied.includes(permission)) {
        findings.push(
          createFinding("UNAUTHORIZED_CAPABILITY", "CRITICAL", `El skill ${skill.id} requiere ${permission}, denegado por installation-policy.yaml.`, {
            subject: `skills.${skill.id}.required_permissions`,
            canonical_authority: "genesis/policies/installation-policy.yaml",
            resolution: "REJECT_SKILL_PERMISSION",
            requires_human_review: true,
          }),
        );
        continue;
      }
      if (!allowed.includes(permission)) {
        findings.push(
          createFinding("UNAUTHORIZED_CAPABILITY", "HIGH", `El skill ${skill.id} requiere ${permission}, no listado en allowed_required_permissions.`, {
            subject: `skills.${skill.id}.required_permissions`,
            canonical_authority: "genesis/policies/installation-policy.yaml",
            resolution: "REVIEW_SKILL_PERMISSION",
            requires_human_review: true,
          }),
        );
      }
    }
    if (skill.validation_status === "unverified") {
      findings.push(
        createFinding("SKILL_UNVERIFIED", "MEDIUM", `El skill ${skill.id} no tiene SKILL.md verificable y no debe activarse por nombre.`, {
          subject: `skills.${skill.id}`,
          canonical_authority: "genesis/policies/installation-policy.yaml",
          resolution: "KEEP_SKILL_INACTIVE",
        }),
      );
    }
  }
  return findings;
}

export function evaluateExceptions({ exceptions, crownPolicy }) {
  const findings = [];
  const domains = crownPolicy?.capability_domains ?? {};
  for (const exception of exceptions) {
    const grants = exception.grants;
    if (!Array.isArray(grants)) {
      findings.push(
        createFinding("EXCEPTION_SCHEMA_INVALID", "HIGH", `La excepción ${exception.id} debe declarar grants como lista (puede ser vacía).`, {
          subject: `exceptions.${exception.id}.grants`,
          canonical_authority: ".agents/compatibility/exceptions.yaml",
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        }),
      );
      continue;
    }
    for (const grant of grants) {
      if (ALLOWED_PERMISSION_DOMAINS.includes(grant) && domains[grant] !== "allow") {
        findings.push(
          createFinding("PERMISSION_ESCALATION", "CRITICAL", `La excepción ${exception.id} concede ${grant}, denegado por crown-policy.yaml.`, {
            subject: `exceptions.${exception.id}.grants.${grant}`,
            canonical_authority: "genesis/policies/crown-policy.yaml",
            resolution: "REJECT_CONFLICTING_CONFIGURATION",
            requires_human_review: true,
          }),
        );
      } else if (!ALLOWED_PERMISSION_DOMAINS.includes(grant)) {
        findings.push(
          createFinding("EXCEPTION_SCHEMA_INVALID", "HIGH", `La excepción ${exception.id} concede un dominio desconocido: ${grant}.`, {
            subject: `exceptions.${exception.id}.grants.${grant}`,
            canonical_authority: ".agents/compatibility/exceptions.yaml",
            resolution: "REJECT_CONFLICTING_CONFIGURATION",
            requires_human_review: true,
          }),
        );
      }
    }
  }
  return findings;
}

export function evaluateMcpConflicts(documents) {
  const findings = [];
  const byServer = new Map();
  for (const document of documents) {
    if (!document?.servers) continue;
    for (const [name, definition] of Object.entries(document.servers)) {
      if (!byServer.has(name)) byServer.set(name, []);
      byServer.get(name).push({ path: document.path, definition });
    }
  }
  for (const [name, occurrences] of [...byServer.entries()].sort(([left], [right]) => left.localeCompare(right))) {
    const distinct = new Set(occurrences.map((occurrence) => JSON.stringify(sortKeys(occurrence.definition))));
    if (distinct.size <= 1) continue;
    findings.push(
      createFinding(
        "CONFIG_CONFLICT",
        "HIGH",
        `El servidor MCP ${name} tiene definiciones distintas en ${occurrences.map((occurrence) => occurrence.path).join(", ")}.`,
        {
          subject: `mcpServers.${name}`,
          canonical_authority: ".mcp.json",
          resolution: "REJECT_CONFLICTING_CONFIGURATION",
          requires_human_review: true,
        },
      ),
    );
  }
  return findings;
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, sortKeys(value[key])]));
  }
  return value;
}

export function extractMcpServers(document) {
  if (!document || typeof document !== "object") return null;
  const servers = document.mcpServers ?? document.servers;
  if (!servers || typeof servers !== "object" || Array.isArray(servers)) return null;
  return servers;
}
