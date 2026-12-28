import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { exists, hashTree, isDirectory, readJson, readText, sha256 } from "./repo.mjs";
import { parseYamlFile } from "./yaml.mjs";

export const CANONICAL = {
  agentsMd: "AGENTS.md",
  constitution: "genesis/constitution/genesis-protocol-v4.md",
  invariants: "genesis/constitution/architectural-invariants.yaml",
  authorityBoundaries: "genesis/constitution/authority-boundaries.yaml",
  federationModel: "genesis/constitution/federation-model.yaml",
  policies: {
    crown: "genesis/policies/crown-policy.yaml",
    execution: "genesis/policies/execution-policy.yaml",
    installation: "genesis/policies/installation-policy.yaml",
    deployment: "genesis/policies/deployment-policy.yaml",
    dataGovernance: "genesis/policies/data-governance.yaml",
  },
  contracts: {
    agent: "genesis/contracts/agent.schema.json",
    skill: "genesis/contracts/skill.schema.json",
    capability: "genesis/contracts/capability.schema.json",
    evidence: "genesis/contracts/evidence.schema.json",
    federation: "genesis/contracts/federation.schema.json",
  },
  registry: {
    agents: ".agents/registry/agents.yaml",
    skills: ".agents/registry/skills.yaml",
    tools: ".agents/registry/tools.yaml",
    providers: ".agents/registry/providers.yaml",
  },
  compatibility: {
    matrix: ".agents/compatibility/matrix.yaml",
    exceptions: ".agents/compatibility/exceptions.yaml",
  },
  adaptersRoot: ".agents/adapters",
  evidence: {
    inventory: ".agents/evidence/manifests/agent-config-inventory.json",
    dependencyGraph: ".agents/evidence/manifests/agent-config-dependency-graph.json",
    duplicates: ".agents/evidence/reports/duplicate-report.json",
    integrity: ".agents/evidence/reports/integrity-report.json",
    validation: ".agents/evidence/reports/constitutional-validation.json",
    migration: ".agents/evidence/reports/migration-report.json",
    migrationMarkdown: ".agents/evidence/reports/migration-report.md",
  },
  skillsRoot: ".agents/skills",
  skillLock: "skills-lock.json",
  federationRegistry: "config/federations/registry.v2.json",
};

export const GOVERNANCE_FILES = [
  CANONICAL.constitution,
  CANONICAL.invariants,
  CANONICAL.authorityBoundaries,
  CANONICAL.federationModel,
  ...Object.values(CANONICAL.policies),
  ...Object.values(CANONICAL.contracts),
  ...Object.values(CANONICAL.registry),
  ...Object.values(CANONICAL.compatibility),
];

export function loadYamlDocument(root, relativePath) {
  if (!exists(root, relativePath)) throw new Error(`Missing canonical file: ${relativePath}`);
  return parseYamlFile(readText(root, relativePath), relativePath);
}

export function loadJsonDocument(root, relativePath) {
  try {
    return readJson(root, relativePath);
  } catch (error) {
    throw new Error(`Cannot parse JSON ${relativePath}: ${error.message}`);
  }
}

export function loadCanonical(root) {
  const policies = Object.fromEntries(
    Object.entries(CANONICAL.policies).map(([key, path]) => [key, { path, document: loadYamlDocument(root, path) }]),
  );
  const schemas = Object.fromEntries(
    Object.entries(CANONICAL.contracts).map(([key, path]) => [key, { path, schema: loadJsonDocument(root, path) }]),
  );
  return {
    invariants: { path: CANONICAL.invariants, document: loadYamlDocument(root, CANONICAL.invariants) },
    authorityBoundaries: { path: CANONICAL.authorityBoundaries, document: loadYamlDocument(root, CANONICAL.authorityBoundaries) },
    federationModel: { path: CANONICAL.federationModel, document: loadYamlDocument(root, CANONICAL.federationModel) },
    policies,
    schemas,
    registries: {
      agents: { path: CANONICAL.registry.agents, document: loadYamlDocument(root, CANONICAL.registry.agents) },
      skills: { path: CANONICAL.registry.skills, document: loadYamlDocument(root, CANONICAL.registry.skills) },
      tools: { path: CANONICAL.registry.tools, document: loadYamlDocument(root, CANONICAL.registry.tools) },
      providers: { path: CANONICAL.registry.providers, document: loadYamlDocument(root, CANONICAL.registry.providers) },
    },
    compatibility: {
      matrix: { path: CANONICAL.compatibility.matrix, document: loadYamlDocument(root, CANONICAL.compatibility.matrix) },
      exceptions: { path: CANONICAL.compatibility.exceptions, document: loadYamlDocument(root, CANONICAL.compatibility.exceptions) },
    },
  };
}

export function parseFrontmatter(text) {
  const normalized = String(text).replace(/^\uFEFF/u, "");
  if (!normalized.startsWith("---\n") && !normalized.startsWith("---\r\n")) {
    return { data: null, body: normalized, hasFrontmatter: false };
  }
  const lines = normalized.split(/\r?\n/u);
  let closing = -1;
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index].trim() === "---") {
      closing = index;
      break;
    }
  }
  if (closing === -1) return { data: null, body: normalized, hasFrontmatter: false };
  const block = lines.slice(1, closing).join("\n");
  const body = lines.slice(closing + 1).join("\n");
  return { data: parseYamlFile(block, "frontmatter"), body, hasFrontmatter: true };
}

export function listSkillDirectories(root, relativeRoot = CANONICAL.skillsRoot) {
  const absolute = join(root, relativeRoot);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.isSymbolicLink())
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right));
}

export function listUnstructuredSkillEntries(root, relativeRoot = CANONICAL.skillsRoot) {
  const absolute = join(root, relativeRoot);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => `${relativeRoot}/${entry.name}`)
    .sort((left, right) => left.localeCompare(right));
}

export function parseAllowedTools(rawValue) {
  if (Array.isArray(rawValue)) return rawValue.map((entry) => String(entry)).flatMap(parseAllowedToolToken);
  if (typeof rawValue === "string") {
    return rawValue
      .split(/\s+/u)
      .map((token) => token.trim())
      .filter(Boolean)
      .flatMap((token) => parseAllowedToolToken(token));
  }
  return [];
}

function parseAllowedToolToken(token) {
  const match = /^([A-Za-z][A-Za-z0-9_-]*)\((.*)\)$/u.exec(token);
  if (!match) return [`tool:${token.toLowerCase()}`];
  const tool = match[1].toLowerCase();
  const command = match[2].replace(/:\*$/u, "").replace(/:\s*$/u, "").toLowerCase();
  if (tool === "bash" && command) return [`bash:${command}`];
  return [`tool:${tool}`];
}

export function buildSkillRegistry(root, { relativeRoot = CANONICAL.skillsRoot, lock = loadSkillLock(root) } = {}) {
  const directoryIds = listSkillDirectories(root, relativeRoot);
  const findings = [];
  const allIds = new Set(directoryIds);
  const skills = directoryIds.map((id) => {
    const skillRelativePath = `${relativeRoot}/${id}`;
    const entryFile = `${skillRelativePath}/SKILL.md`;
    const hasSkillFile = exists(root, entryFile);
    let frontmatter = null;
    let body = "";
    if (hasSkillFile) {
      const parsed = parseFrontmatter(readText(root, entryFile));
      frontmatter = parsed.data ?? {};
      body = parsed.body;
    } else {
      findings.push({
        code: "SKILL_ENTRY_MISSING",
        severity: "MEDIUM",
        subject: skillRelativePath,
        detail: "Directory has no SKILL.md; registered as unverified and cannot be activated by name.",
      });
    }
    const metadata = frontmatter && typeof frontmatter.metadata === "object" && frontmatter.metadata !== null ? frontmatter.metadata : {};
    const version = typeof metadata.version === "string" && metadata.version.trim() !== "" ? metadata.version.trim() : "unversioned";
    if (version === "unversioned") {
      findings.push({
        code: "SKILL_VERSION_ABSENT",
        severity: "LOW",
        subject: skillRelativePath,
        detail: "SKILL.md metadata.version is absent; registry records version as unversioned (CROWN-AGENT-002 residual gap).",
      });
    }
    const lockEntry = lock && lock.skills && typeof lock.skills === "object" ? lock.skills[id] : null;
    const provenance = lockEntry
      ? {
          source: String(lockEntry.source ?? "skills.sh"),
          source_type: String(lockEntry.sourceType ?? "well-known"),
          ...(typeof lockEntry.sourceUrl === "string" ? { source_url: lockEntry.sourceUrl } : {}),
        }
      : { source: "repository", source_type: "in-repo" };
    const contentHash = hashTree(root, skillRelativePath);
    return {
      id,
      version,
      provenance,
      content_hash: contentHash.digest,
      file_count: contentHash.fileCount,
      entry_file: hasSkillFile ? "SKILL.md" : null,
      hidden: frontmatter?.hidden === true,
      required_permissions: [...new Set(parseAllowedTools(frontmatter?.["allowed-tools"]))].sort(),
      dependencies: [],
      validation_status: hasSkillFile ? "declared" : "unverified",
      _body: body,
    };
  });
  const idMatcher = buildIdMatcher([...allIds]);
  for (const skill of skills) {
    skill.dependencies = detectSkillReferences(skill._body, skill.id, idMatcher);
    delete skill._body;
  }
  return { skills, findings, lockPresent: Boolean(lock) };
}

function buildIdMatcher(ids) {
  const escaped = ids
    .slice()
    .sort((left, right) => right.length - left.length)
    .map((id) => id.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  return escaped.length === 0 ? null : new RegExp(`(?<![A-Za-z0-9-])(${escaped.join("|")})(?![A-Za-z0-9-])`, "gu");
}

export function detectSkillReferences(text, selfId, matcher) {
  if (!matcher || !text) return [];
  const found = new Set();
  for (const match of text.matchAll(matcher)) {
    if (match[1] !== selfId) found.add(match[1]);
  }
  return [...found].sort((left, right) => left.localeCompare(right));
}

export function loadSkillLock(root) {
  if (!exists(root, CANONICAL.skillLock)) return null;
  try {
    return readJson(root, CANONICAL.skillLock);
  } catch {
    return null;
  }
}

export function readFederationCodes(root) {
  if (!exists(root, CANONICAL.federationRegistry)) return null;
  try {
    const registry = readJson(root, CANONICAL.federationRegistry);
    if (!Array.isArray(registry.federations)) return null;
    return registry.federations
      .filter((entry) => entry && typeof entry.code === "string")
      .map((entry) => ({ code: entry.code, name: String(entry.name ?? "") }));
  } catch {
    return null;
  }
}

export function fileDigest(root, relativePath) {
  if (!exists(root, relativePath)) return null;
  const stat = statSync(join(root, relativePath));
  if (!stat.isFile()) return null;
  return sha256(readText(root, relativePath));
}

export function directoryDigest(root, relativePath) {
  if (!isDirectory(root, relativePath)) return null;
  return hashDirectory(root, relativePath);
}
