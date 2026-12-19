import { createHash, createPublicKey, verify as verifySignature } from "node:crypto";

export const BIBLIO_GOVERNANCE_CONTRACT_VERSION = "1.0.0" as const;

export type SPDXLicenseId =
  | "CC-BY-4.0"
  | "Apache-2.0"
  | "AGPL-3.0-only"
  | "AGPL-3.0-or-later"
  | "MIT"
  | "BSD-3-Clause"
  | "UNLICENSED";

export type LicenseDomain =
  | "SCIENTIFIC_DOCUMENTATION"
  | "INTEROPERABILITY"
  | "COMMUNITY_SERVER"
  | "COMMERCIAL"
  | "THIRD_PARTY"
  | "PRIVATE_DATA";

export interface LicenseAssignment {
  assetId: string;
  packageName: string;
  domain: LicenseDomain;
  spdxExpression: string;
  publicDistribution: boolean;
  approvedBy: string;
  approvedAtIso: string;
  rightsBasis: "OWNED" | "CONTRIBUTOR_GRANT" | "THIRD_PARTY_PERMISSION" | "SERVICE_CONTRACT";
  instrumentRef?: string;
}

const ALLOWED_SPDX_IDS = new Set<SPDXLicenseId>([
  "CC-BY-4.0", "Apache-2.0", "AGPL-3.0-only", "AGPL-3.0-or-later",
  "MIT", "BSD-3-Clause", "UNLICENSED",
]);

function isIsoDate(value: string): boolean {
  return typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * This is a conservative SPDX-expression parser for the identifiers supported by
 * this package. It intentionally rejects unknown identifiers and malformed logic.
 * It is not a substitute for legal review or a complete SPDX parser.
 */
export function validateSpdxExpression(expression: string): { valid: boolean; reason?: string } {
  if (!nonEmpty(expression) || expression.length > 256) {
    return { valid: false, reason: "SPDX expression is empty or too long." };
  }
  const tokenPattern = /[A-Za-z0-9.-]+|\(|\)|\bAND\b|\bOR\b|\bWITH\b/g;
  const tokens = expression.match(tokenPattern);
  const residue = expression.replace(tokenPattern, "").replace(/\s+/g, "");
  if (!tokens || residue.length > 0) {
    return { valid: false, reason: "SPDX expression contains unsupported syntax." };
  }
  let expectLicense = true;
  let depth = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === "(") {
      if (!expectLicense) return { valid: false, reason: "Unexpected opening parenthesis." };
      depth += 1;
      continue;
    }
    if (token === ")") {
      if (expectLicense || depth === 0) return { valid: false, reason: "Unbalanced or empty parentheses." };
      depth -= 1;
      expectLicense = false;
      continue;
    }
    if (token === "AND" || token === "OR") {
      if (expectLicense) return { valid: false, reason: "Unexpected logical operator." };
      expectLicense = true;
      continue;
    }
    if (token === "WITH") {
      return { valid: false, reason: "WITH exceptions are not supported by this registry." };
    }
    if (!ALLOWED_SPDX_IDS.has(token as SPDXLicenseId)) {
      return { valid: false, reason: `SPDX identifier is not allowlisted: ${token}` };
    }
    if (!expectLicense) return { valid: false, reason: "Missing AND/OR between license identifiers." };
    expectLicense = false;
  }
  if (depth !== 0 || expectLicense) return { valid: false, reason: "Incomplete SPDX expression." };
  return { valid: true };
}

export function validateLicenseAssignment(input: LicenseAssignment): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const expression = validateSpdxExpression(input.spdxExpression);
  if (!expression.valid) reasons.push(expression.reason ?? "Invalid SPDX expression.");
  if (!nonEmpty(input.assetId) || !nonEmpty(input.packageName) || !nonEmpty(input.approvedBy)) {
    reasons.push("assetId, packageName and approvedBy are required.");
  }
  if (!isIsoDate(input.approvedAtIso)) reasons.push("approvedAtIso must be an ISO-compatible date.");
  if (input.domain === "COMMERCIAL" && !input.instrumentRef?.trim()) {
    reasons.push("Commercial assets require an explicit contract or instrument reference.");
  }
  if (input.domain === "THIRD_PARTY" && input.rightsBasis !== "THIRD_PARTY_PERMISSION") {
    reasons.push("Third-party assets require a recorded third-party permission basis.");
  }
  if (input.domain === "PRIVATE_DATA" && input.publicDistribution) {
    reasons.push("Private data cannot be marked for public distribution.");
  }
  if (input.rightsBasis === "SERVICE_CONTRACT" && !input.instrumentRef?.trim()) {
    reasons.push("Service-contract rights require an instrument reference.");
  }
  if (input.publicDistribution && input.spdxExpression === "UNLICENSED") {
    reasons.push("UNLICENSED cannot be represented as an open public grant.");
  }
  return { valid: reasons.length === 0, reasons };
}

export interface TAMVAuthorshipManifest {
  schemaVersion: "1.0";
  projectId: string;
  artifactId: string;
  title: string;
  creator: { displayName: string; orcid?: string; isni?: string };
  organization: string;
  attribution: string;
  licenseExpression: string;
  sourceRepository?: string;
  sourceCommit?: string;
  createdAtIso: string;
  artifactHashSha256: string;
  signature?: { algorithm: "Ed25519"; keyId: string; signatureBase64: string };
}

export function canonicalizeManifestPayload(manifest: Omit<TAMVAuthorshipManifest, "signature" | "artifactHashSha256">): string {
  return JSON.stringify({
    schemaVersion: manifest.schemaVersion,
    projectId: manifest.projectId,
    artifactId: manifest.artifactId,
    title: manifest.title,
    creator: {
      displayName: manifest.creator.displayName,
      ...(manifest.creator.orcid ? { orcid: manifest.creator.orcid } : {}),
      ...(manifest.creator.isni ? { isni: manifest.creator.isni } : {}),
    },
    organization: manifest.organization,
    attribution: manifest.attribution,
    licenseExpression: manifest.licenseExpression,
    ...(manifest.sourceRepository ? { sourceRepository: manifest.sourceRepository } : {}),
    ...(manifest.sourceCommit ? { sourceCommit: manifest.sourceCommit } : {}),
    createdAtIso: manifest.createdAtIso,
  });
}

export function sha256Hex(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

export function validateAuthorshipManifest(manifest: TAMVAuthorshipManifest): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const [name, value] of Object.entries({
    projectId: manifest.projectId,
    artifactId: manifest.artifactId,
    title: manifest.title,
    creator: manifest.creator?.displayName,
    organization: manifest.organization,
    attribution: manifest.attribution,
  })) {
    if (!nonEmpty(value)) reasons.push(`${name} is required.`);
  }
  if (manifest.schemaVersion !== "1.0") reasons.push("Unsupported authorship manifest schema version.");
  if (!/^[a-f0-9]{64}$/i.test(manifest.artifactHashSha256)) reasons.push("artifactHashSha256 must be a 32-byte SHA-256 hex digest.");
  if (!isIsoDate(manifest.createdAtIso)) reasons.push("createdAtIso must be an ISO-compatible date.");
  const license = validateSpdxExpression(manifest.licenseExpression);
  if (!license.valid) reasons.push(license.reason ?? "Invalid license expression.");
  if (manifest.creator?.orcid && !/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(manifest.creator.orcid)) {
    reasons.push("ORCID must use the canonical 16-character hyphenated form.");
  }
  if (manifest.creator?.isni && !/^\d{4} \d{4} \d{4} \d{3}[\dX]$/.test(manifest.creator.isni)) {
    reasons.push("ISNI must use the canonical spaced form.");
  }
  if (manifest.signature && (
    manifest.signature.algorithm !== "Ed25519" ||
    !nonEmpty(manifest.signature.keyId) ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(manifest.signature.signatureBase64)
  )) {
    reasons.push("Signature metadata is malformed.");
  }
  return { valid: reasons.length === 0, reasons };
}

/**
 * Verifies a detached Ed25519 signature over canonical manifest metadata.
 * The artifact bytes must be hashed separately and compared with artifactHashSha256.
 * A valid signature proves control of the supplied public key, not legal ownership.
 */
export function verifyArtifactHash(manifest: TAMVAuthorshipManifest, artifactBytes: string | Uint8Array): boolean {
  return /^[a-f0-9]{64}$/i.test(manifest.artifactHashSha256)
    && sha256Hex(artifactBytes).toLowerCase() === manifest.artifactHashSha256.toLowerCase();
}

export function verifyAuthorshipManifestSignature(
  manifest: TAMVAuthorshipManifest,
  publicKeyPem: string,
): boolean {
  if (!manifest.signature || manifest.signature.algorithm !== "Ed25519") return false;
  const validation = validateAuthorshipManifest(manifest);
  if (!validation.valid) return false;
  try {
    const metadata = canonicalizeManifestPayload({
      schemaVersion: manifest.schemaVersion,
      projectId: manifest.projectId,
      artifactId: manifest.artifactId,
      title: manifest.title,
      creator: manifest.creator,
      organization: manifest.organization,
      attribution: manifest.attribution,
      licenseExpression: manifest.licenseExpression,
      ...(manifest.sourceRepository ? { sourceRepository: manifest.sourceRepository } : {}),
      ...(manifest.sourceCommit ? { sourceCommit: manifest.sourceCommit } : {}),
      createdAtIso: manifest.createdAtIso,
    });
    // Bind the digest into the signed payload to prevent digest substitution.
    const payload = JSON.stringify({ metadata, artifactHashSha256: manifest.artifactHashSha256.toLowerCase() });
    return verifySignature(
      null,
      Buffer.from(payload, "utf8"),
      createPublicKey(publicKeyPem),
      Buffer.from(manifest.signature.signatureBase64, "base64"),
    );
  } catch {
    return false;
  }
}

export type ContributionReviewStatus = "SUBMITTED" | "UNDER_REVIEW" | "ACCEPTED" | "REJECTED";
export interface ContributionRecord {
  contributionId: string;
  repositoryId: string;
  contributorId: string;
  commitSha: string;
  affectedFiles: string[];
  declaredLicense: string;
  rightsDeclarationRef?: string;
  reviewStatus: ContributionReviewStatus;
  acceptedAtIso?: string;
}

const CONTRIBUTION_TRANSITIONS: Record<ContributionReviewStatus, readonly ContributionReviewStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "REJECTED"],
  UNDER_REVIEW: ["ACCEPTED", "REJECTED"],
  ACCEPTED: [],
  REJECTED: [],
};

export function transitionContribution(
  record: ContributionRecord,
  nextStatus: ContributionReviewStatus,
  evidence: { technicalReviewPassed: boolean; securityReviewPassed: boolean; licenseReviewPassed: boolean; rightsDeclarationRef?: string; nowIso?: string },
): ContributionRecord {
  if (!CONTRIBUTION_TRANSITIONS[record.reviewStatus].includes(nextStatus)) {
    throw new Error(`Invalid contribution transition: ${record.reviewStatus} -> ${nextStatus}`);
  }
  if (nextStatus === "ACCEPTED") {
    if (!evidence.technicalReviewPassed || !evidence.securityReviewPassed || !evidence.licenseReviewPassed) {
      throw new Error("Contribution acceptance requires technical, security and license reviews to pass.");
    }
    if (!nonEmpty(evidence.rightsDeclarationRef ?? record.rightsDeclarationRef)) {
      throw new Error("Contribution acceptance requires a recorded rights declaration.");
    }
    if (!/^[a-f0-9]{40,64}$/i.test(record.commitSha)) throw new Error("Contribution commit SHA is malformed.");
    if (!record.affectedFiles.length || record.affectedFiles.some((file) => !nonEmpty(file))) {
      throw new Error("Contribution must identify its affected files.");
    }
  }
  const updated: ContributionRecord = { ...record, affectedFiles: [...record.affectedFiles], reviewStatus: nextStatus };
  if (nextStatus === "ACCEPTED") {
    updated.acceptedAtIso = evidence.nowIso ?? new Date().toISOString();
    updated.rightsDeclarationRef = evidence.rightsDeclarationRef ?? record.rightsDeclarationRef;
  }
  return updated;
}

export type GovernanceDecisionType =
  | "POLICY_CHANGE" | "ARCHITECTURE_CHANGE" | "LICENSE_CHANGE" | "SECURITY_EXCEPTION"
  | "RELEASE_APPROVAL" | "KNOWLEDGE_PROMOTION";
export type GovernanceDecisionStatus = "PROPOSED" | "APPROVED" | "REJECTED" | "SUPERSEDED";
export interface GovernanceDecision {
  decisionId: string;
  subjectId: string;
  decisionType: GovernanceDecisionType;
  proposerId: string;
  approverIds: string[];
  rationale: string;
  supportingEvidenceIds: string[];
  previousDecisionId?: string;
  effectiveAtIso: string;
  status: GovernanceDecisionStatus;
}

const DECISION_TYPES_REQUIRING_EVIDENCE = new Set<GovernanceDecisionType>([
  "LICENSE_CHANGE", "SECURITY_EXCEPTION", "RELEASE_APPROVAL", "KNOWLEDGE_PROMOTION",
]);

export function validateGovernanceDecision(decision: GovernanceDecision): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (![decision.decisionId, decision.subjectId, decision.proposerId, decision.rationale].every(nonEmpty)) {
    reasons.push("Decision identity, subject, proposer and rationale are required.");
  }
  if (!isIsoDate(decision.effectiveAtIso)) reasons.push("effectiveAtIso must be an ISO-compatible date.");
  if (decision.status === "APPROVED" && decision.approverIds.length === 0) {
    reasons.push("Approved decisions require at least one approver.");
  }
  if (DECISION_TYPES_REQUIRING_EVIDENCE.has(decision.decisionType) && decision.supportingEvidenceIds.length === 0) {
    reasons.push(`${decision.decisionType} requires supporting evidence references.`);
  }
  if (decision.approverIds.length === 1 && decision.approverIds[0] === decision.proposerId && decision.status === "APPROVED") {
    reasons.push("The proposer cannot be the sole approver of their own decision.");
  }
  return { valid: reasons.length === 0, reasons };
}

export type SystemOperationalState =
  | "HEALTHY" | "DEGRADED" | "OFFLINE" | "READ_ONLY" | "RECOVERY_REQUIRED" | "SECURITY_LOCKDOWN";
export interface ComponentHealth {
  componentId: string;
  state: SystemOperationalState;
  checkedAtIso: string;
  reasonCode?: string;
}

const STATE_SEVERITY: Record<SystemOperationalState, number> = {
  HEALTHY: 0, DEGRADED: 1, OFFLINE: 2, READ_ONLY: 3, RECOVERY_REQUIRED: 4, SECURITY_LOCKDOWN: 5,
};

export function deriveAggregateOperationalState(components: readonly ComponentHealth[]): SystemOperationalState {
  if (components.length === 0) return "OFFLINE";
  return components.reduce<SystemOperationalState>(
    (worst, component) => STATE_SEVERITY[component.state] > STATE_SEVERITY[worst] ? component.state : worst,
    "HEALTHY",
  );
}

export type OperationalEventStatus = "SUCCESS" | "PARTIAL" | "FAILED" | "BLOCKED";
export interface OperationalEvent {
  eventId: string;
  operationId: string;
  component: string;
  operation: string;
  startedAtIso: string;
  completedAtIso?: string;
  status: OperationalEventStatus;
  durationMs?: number;
  errorCode?: string;
  traceId?: string;
  policyDecisionId?: string;
  metadata?: Record<string, string | number | boolean | null>;
}

const SENSITIVE_KEY = /password|secret|token|private.?key|authorization|cookie|prompt|document.?content|ciphertext|email|phone/i;
export function sanitizeOperationalEvent(event: OperationalEvent): OperationalEvent {
  const metadata: OperationalEvent["metadata"] = {};
  for (const [key, value] of Object.entries(event.metadata ?? {})) {
    if (!SENSITIVE_KEY.test(key)) metadata[key] = value;
  }
  return { ...event, metadata };
}

export interface TAMVFederationAdapter {
  federationId: string;
  adapterVersion: string;
  supportedCapabilities: string[];
  supportedSchemas: string[];
  trustDomain: string;
  healthCheck(): Promise<{ healthy: boolean; checkedAtIso: string }>;
}

export interface BiblioGraphCompatibility {
  application: string;
  version: string;
  compatibility: {
    graphSchema: string;
    evidenceSchema: string;
    vaultEnvelope: string;
    bundleFormat: string;
    bookpiContract: string;
    mcpInterface?: string;
    policyVersion?: string;
  };
}

export function validateCompatibilityContract(value: BiblioGraphCompatibility): { valid: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!nonEmpty(value.application) || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value.version)) {
    reasons.push("Application name and semantic version are required.");
  }
  for (const [key, version] of Object.entries(value.compatibility)) {
    if (version !== undefined && !/^\d+\.\d+(?:\.\d+)?$/.test(version)) {
      reasons.push(`Compatibility field ${key} must use an explicit numeric schema version.`);
    }
  }
  return { valid: reasons.length === 0, reasons };
}

export function hashOperationalEvent(event: OperationalEvent): string {
  return sha256Hex(JSON.stringify({
    eventId: event.eventId,
    operationId: event.operationId,
    component: event.component,
    operation: event.operation,
    startedAtIso: event.startedAtIso,
    ...(event.completedAtIso ? { completedAtIso: event.completedAtIso } : {}),
    status: event.status,
    ...(event.durationMs !== undefined ? { durationMs: event.durationMs } : {}),
    ...(event.errorCode ? { errorCode: event.errorCode } : {}),
    ...(event.traceId ? { traceId: event.traceId } : {}),
    ...(event.policyDecisionId ? { policyDecisionId: event.policyDecisionId } : {}),
    ...(event.metadata ? { metadata: sanitizeOperationalEvent(event).metadata } : {}),
  }));
}
