import { createHash, randomUUID } from "node:crypto";

export const BIBLIO_GRAPH_SCHEMA_VERSION = "3.0" as const;

export const ENTITY_KINDS = [
  "BOOK", "BOOK_EDITION", "BOOK_CHAPTER", "PAPER", "PREPRINT", "THESIS", "REPORT",
  "DATASET", "SOFTWARE", "REPOSITORY", "RELEASE", "DOCUMENT", "CONCEPT", "TOPIC",
  "THEORY", "METHOD", "ALGORITHM", "PROTOCOL", "STANDARD", "TECHNOLOGY", "ONTOLOGY",
  "CLAIM", "EVIDENCE", "EVIDENCE_SPAN", "ASSESSMENT", "CONTRADICTION", "RETRACTION",
  "CORRECTION", "PERSON", "ORGANIZATION", "RESEARCH_GROUP", "PROJECT", "INSTITUTION",
  "SKILL", "TOOL", "AGENT", "WORKFLOW", "PROMPT", "PROMPT_VERSION", "CAPABILITY", "POLICY",
  "AUDIO", "VIDEO", "TRANSCRIPT", "TIMECODE", "IMAGE", "DIAGRAM", "EXERCISE", "LESSON",
  "AUDIT_EVENT", "AUTHORIZATION_DECISION", "INTEGRITY_MANIFEST", "SIGNATURE", "KNOWLEDGE_VERSION",
  "TRUST_ASSERTION",
] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

export const ENTITY_STATES = [
  "DISCOVERED", "IDENTIFIED", "DOCUMENTED", "EVIDENCE_ANCHORED", "VERIFIED",
  "CONTRADICTED", "RETRACTED", "REJECTED",
] as const;
export type EntityState = (typeof ENTITY_STATES)[number];

export const RELATIONS = [
  "CITES", "REFERENCES", "PUBLISHED_BY", "AUTHORED_BY", "VERSION_OF", "SUPERSEDES",
  "DERIVED_FROM", "IMPLEMENTS", "DESCRIBES", "SUPPORTS", "CONTRADICTS", "REFINES",
  "EXTENDS", "REPLICATES", "CHALLENGES", "USES_METHOD", "EVALUATES", "IS_A", "PART_OF",
  "INSTANCE_OF", "RELATED_TO", "EQUIVALENT_TO", "DEPENDS_ON", "REQUIRES_SKILL", "USES_TOOL",
  "EXECUTES_WORKFLOW", "CONTROLLED_BY_POLICY", "AUTHORIZED_BY", "EXTRACTED_FROM",
  "VERIFIED_AGAINST", "SIGNED_BY", "IMPORTED_FROM", "GENERATED_BY", "SUPPORTED_BY",
  "CONTRADICTED_BY", "EVIDENCE_FOR", "EVALUATES_CLAIM",
] as const;
export type RelationKind = (typeof RELATIONS)[number];

export type AssertionStatus = "PROPOSED" | "EVIDENCE_PENDING" | "ASSESSED" | "VERIFIED" | "REJECTED";
export type EdgeDirection = "DIRECTED" | "UNDIRECTED";

export interface TemporalMetadata {
  createdAtIso: string;
  updatedAtIso: string;
  validFromIso?: string;
  validUntilIso?: string;
  observedAtIso?: string;
  revision: number;
  supersedesRevision?: number;
}

export interface GraphEntityV3 {
  schemaVersion: typeof BIBLIO_GRAPH_SCHEMA_VERSION;
  id: string;
  kind: EntityKind;
  title: string;
  description?: string;
  identifiers: Array<{ scheme: string; value: string }>;
  language: string;
  tags: string[];
  state: EntityState;
  provenanceIds: string[];
  evidenceIds: string[];
  temporal: TemporalMetadata;
}

export interface KnowledgeEdgeV3 {
  edgeId: string;
  sourceId: string;
  targetId: string;
  relation: RelationKind;
  direction: EdgeDirection;
  weight: number | null;
  assertionStatus: AssertionStatus;
  evidenceIds: string[];
  provenanceId: string;
  policyVersion: string;
  createdAtIso: string;
  validFromIso?: string;
  validUntilIso?: string;
}

export interface AuthorizationDecision {
  decisionId: string;
  principalId: string;
  resourceId: string;
  action: string;
  permitted: boolean;
  policyVersion: string;
  evaluatedAtIso: string;
  expiresAtIso?: string;
  constraints: string[];
}

/**
 * Must be implemented at a trusted server boundary. The graph never accepts a
 * caller-supplied AuthorizationDecision as proof of permission.
 */
export interface AuthorizationBoundary {
  authorize(input: {
    principalId: string;
    resourceId: string;
    action: string;
    expectedPolicyVersion?: string;
  }): Promise<AuthorizationDecision>;
}

export interface GraphAuditEvent {
  eventId: string;
  sequence: number;
  occurredAtIso: string;
  principalId: string;
  action: string;
  resourceId: string;
  decisionId: string;
  policyVersion: string;
  payloadHashSha256: string;
  previousHashSha256: string | null;
  eventHashSha256: string;
}

export class BiblioGraphError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BiblioGraphError";
    this.code = code;
  }
}

const KIND_SET = new Set<string>(ENTITY_KINDS);
const RELATION_SET = new Set<string>(RELATIONS);
const STATE_SET = new Set<string>(ENTITY_STATES);
const MAX_TITLE = 2_000;
const MAX_DESCRIPTION = 30_000;
const MAX_TAGS = 100;

function isoNow(): string {
  return new Date().toISOString();
}
function validIso(value: string | undefined): boolean {
  return value === undefined || (Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value);
}
function clone<T>(value: T): T {
  return structuredClone(value);
}
function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") { const encoded = JSON.stringify(value); return encoded === undefined ? "null" : encoded; }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}
function digestEvent(event: Omit<GraphAuditEvent, "eventHashSha256">): string {
  return sha256(canonical(event));
}
function validateEntityInput(input: Omit<GraphEntityV3, "schemaVersion" | "state" | "temporal">): void {
  if (!input.id.trim() || input.id.length > 256) throw new BiblioGraphError("ENTITY_ID_INVALID", "El ID de entidad es obligatorio y tiene un límite de 256 caracteres.");
  if (!KIND_SET.has(input.kind)) throw new BiblioGraphError("ENTITY_KIND_INVALID", "El tipo de entidad no está registrado en el esquema.");
  if (!input.title.trim() || input.title.length > MAX_TITLE) throw new BiblioGraphError("ENTITY_TITLE_INVALID", "El título está vacío o excede el límite permitido.");
  if ((input.description?.length ?? 0) > MAX_DESCRIPTION) throw new BiblioGraphError("ENTITY_DESCRIPTION_TOO_LARGE", "La descripción excede el límite permitido.");
  if (input.tags.length > MAX_TAGS || input.tags.some((tag) => !tag.trim() || tag.length > 128)) throw new BiblioGraphError("ENTITY_TAGS_INVALID", "Las etiquetas no cumplen los límites de esquema.");
  if (input.identifiers.some((item) => !item.scheme.trim() || !item.value.trim() || item.scheme.length > 64 || item.value.length > 1_024)) {
    throw new BiblioGraphError("ENTITY_IDENTIFIERS_INVALID", "Uno o más identificadores son inválidos.");
  }
}
function validateEdgeTypes(source: GraphEntityV3, target: GraphEntityV3, relation: RelationKind): void {
  const pairs: Partial<Record<RelationKind, Array<[EntityKind, EntityKind]>>> = {
    CITES: [["PAPER", "PAPER"], ["PAPER", "BOOK"], ["PREPRINT", "PAPER"], ["BOOK_CHAPTER", "PAPER"]],
    REFERENCES: [["DOCUMENT", "DOCUMENT"], ["PAPER", "DOCUMENT"], ["PAPER", "PAPER"]],
    AUTHORED_BY: [["PAPER", "PERSON"], ["BOOK", "PERSON"], ["DOCUMENT", "PERSON"], ["SOFTWARE", "PERSON"]],
    PUBLISHED_BY: [["PAPER", "ORGANIZATION"], ["BOOK", "ORGANIZATION"], ["REPORT", "ORGANIZATION"]],
    VERSION_OF: [["BOOK_EDITION", "BOOK"], ["RELEASE", "SOFTWARE"], ["PREPRINT", "PAPER"], ["DOCUMENT", "DOCUMENT"]],
    SUPERSEDES: [["DOCUMENT", "DOCUMENT"], ["RELEASE", "RELEASE"], ["KNOWLEDGE_VERSION", "KNOWLEDGE_VERSION"]],
    DERIVED_FROM: [["DOCUMENT", "DOCUMENT"], ["DATASET", "DATASET"], ["CLAIM", "EVIDENCE"], ["SOFTWARE", "SOFTWARE"]],
    SUPPORTS: [["EVIDENCE", "CLAIM"], ["EVIDENCE_SPAN", "CLAIM"], ["PAPER", "CLAIM"], ["DATASET", "CLAIM"]],
    CONTRADICTS: [["EVIDENCE", "CLAIM"], ["EVIDENCE_SPAN", "CLAIM"], ["PAPER", "CLAIM"], ["CLAIM", "CLAIM"]],
    SUPPORTED_BY: [["CLAIM", "EVIDENCE"], ["CLAIM", "EVIDENCE_SPAN"]],
    CONTRADICTED_BY: [["CLAIM", "EVIDENCE"], ["CLAIM", "EVIDENCE_SPAN"]],
    EVALUATES_CLAIM: [["ASSESSMENT", "CLAIM"]],
    EXTRACTED_FROM: [["EVIDENCE", "DOCUMENT"], ["EVIDENCE_SPAN", "DOCUMENT"], ["TRANSCRIPT", "AUDIO"], ["TRANSCRIPT", "VIDEO"]],
    VERIFIED_AGAINST: [["ASSESSMENT", "EVIDENCE"], ["ASSESSMENT", "DOCUMENT"]],
    SIGNED_BY: [["DOCUMENT", "PERSON"], ["INTEGRITY_MANIFEST", "PERSON"], ["INTEGRITY_MANIFEST", "ORGANIZATION"]],
    IMPLEMENTS: [["SOFTWARE", "PROTOCOL"], ["SOFTWARE", "STANDARD"], ["SKILL", "WORKFLOW"], ["SOFTWARE", "ALGORITHM"]],
    USES_METHOD: [["PAPER", "METHOD"], ["PROJECT", "METHOD"], ["WORKFLOW", "METHOD"]],
    REQUIRES_SKILL: [["WORKFLOW", "SKILL"], ["AGENT", "SKILL"]],
    USES_TOOL: [["AGENT", "TOOL"], ["SKILL", "TOOL"], ["WORKFLOW", "TOOL"]],
    CONTROLLED_BY_POLICY: [["SKILL", "POLICY"], ["PROMPT", "POLICY"], ["WORKFLOW", "POLICY"]],
    AUTHORIZED_BY: [["AUDIT_EVENT", "AUTHORIZATION_DECISION"], ["KNOWLEDGE_VERSION", "AUTHORIZATION_DECISION"]],
  };
  const allowed = pairs[relation];
  if (!allowed) {
    throw new BiblioGraphError("EDGE_RELATION_PAIR_UNDEFINED", `La relación ${relation} aún no tiene una política explícita de tipos; se rechaza por defecto.`);
  }
  if (!allowed.some(([from, to]) => source.kind === from && target.kind === to)) {
    throw new BiblioGraphError("EDGE_TYPE_PAIR_INVALID", `${relation} no está permitido entre ${source.kind} y ${target.kind}.`);
  }
}

export class BiblioGraphCoreV3 {
  readonly #nodes = new Map<string, GraphEntityV3>();
  readonly #edges = new Map<string, KnowledgeEdgeV3>();
  readonly #audit: GraphAuditEvent[] = [];
  readonly #authorization: AuthorizationBoundary;
  readonly #policyVersion: string;

  constructor(authorization: AuthorizationBoundary, policyVersion: string) {
    if (!policyVersion.trim()) throw new BiblioGraphError("POLICY_VERSION_REQUIRED", "policyVersion es obligatorio.");
    this.#authorization = authorization;
    this.#policyVersion = policyVersion;
  }

  get nodeCount(): number { return this.#nodes.size; }
  get edgeCount(): number { return this.#edges.size; }
  get auditEvents(): GraphAuditEvent[] { return clone(this.#audit); }

  async registerEntity(principalId: string, input: Omit<GraphEntityV3, "schemaVersion" | "state" | "temporal">): Promise<GraphEntityV3> {
    validateEntityInput(input);
    if (this.#nodes.has(input.id)) throw new BiblioGraphError("ENTITY_ALREADY_EXISTS", "El ID ya existe; use una operación de revisión explícita.");
    const decision = await this.#authorize(principalId, input.id, "graph.write_proposal");
    const now = isoNow();
    const entity: GraphEntityV3 = {
      ...clone(input),
      schemaVersion: BIBLIO_GRAPH_SCHEMA_VERSION,
      state: "DISCOVERED",
      temporal: { createdAtIso: now, updatedAtIso: now, observedAtIso: now, revision: 1 },
    };
    this.#nodes.set(entity.id, entity);
    this.#recordAudit(principalId, "CREATE_NODE", entity.id, decision, entity);
    return clone(entity);
  }

  async proposeEdge(principalId: string, input: Omit<KnowledgeEdgeV3, "edgeId" | "assertionStatus" | "createdAtIso" | "policyVersion"> & { edgeId?: string }): Promise<KnowledgeEdgeV3> {
    const source = this.#nodes.get(input.sourceId);
    const target = this.#nodes.get(input.targetId);
    if (!source || !target) throw new BiblioGraphError("EDGE_ENDPOINT_MISSING", "Ambos extremos de la arista deben existir.");
    if (!RELATION_SET.has(input.relation)) throw new BiblioGraphError("EDGE_RELATION_INVALID", "La relación no está registrada.");
    if (input.weight !== null && (!Number.isFinite(input.weight) || input.weight < 0 || input.weight > 1)) {
      throw new BiblioGraphError("EDGE_WEIGHT_INVALID", "El peso debe ser null o un número finito entre 0 y 1; no representa probabilidad de verdad.");
    }
    if (!input.provenanceId.trim()) throw new BiblioGraphError("EDGE_PROVENANCE_REQUIRED", "Toda arista requiere un identificador de procedencia.");
    if (input.evidenceIds.length > 100 || input.evidenceIds.some((id) => !id.trim())) throw new BiblioGraphError("EDGE_EVIDENCE_INVALID", "La lista de evidencias no cumple el esquema.");
    for (const evidenceId of input.evidenceIds) {
      const evidence = this.#nodes.get(evidenceId);
      if (!evidence || !["EVIDENCE", "EVIDENCE_SPAN", "ASSESSMENT"].includes(evidence.kind)) {
        throw new BiblioGraphError("EDGE_EVIDENCE_REFERENCE_INVALID", `La referencia de evidencia ${evidenceId} no apunta a una entidad de evidencia registrada.`);
      }
    }
    if (!validIso(input.validFromIso) || !validIso(input.validUntilIso)) throw new BiblioGraphError("EDGE_TEMPORAL_INVALID", "Los límites temporales deben ser fechas ISO válidas.");
    if (input.validFromIso && input.validUntilIso && Date.parse(input.validFromIso) > Date.parse(input.validUntilIso)) {
      throw new BiblioGraphError("EDGE_TEMPORAL_RANGE_INVALID", "validFromIso no puede ser posterior a validUntilIso.");
    }
    validateEdgeTypes(source, target, input.relation);
    if (["SUPPORTS", "CONTRADICTS", "SUPPORTED_BY", "CONTRADICTED_BY", "DERIVED_FROM", "IMPLEMENTS"].includes(input.relation) && input.evidenceIds.length === 0) {
      throw new BiblioGraphError("EDGE_EVIDENCE_REQUIRED", `${input.relation} exige al menos una referencia de evidencia.`);
    }
    const edgeId = input.edgeId ?? randomUUID();
    if (this.#edges.has(edgeId)) throw new BiblioGraphError("EDGE_ALREADY_EXISTS", "El identificador de arista ya existe.");
    const decision = await this.#authorize(principalId, edgeId, "graph.write_proposal");
    const edge: KnowledgeEdgeV3 = {
      ...clone(input),
      edgeId,
      assertionStatus: "PROPOSED",
      policyVersion: decision.policyVersion,
      createdAtIso: isoNow(),
    };
    this.#edges.set(edgeId, edge);
    this.#recordAudit(principalId, "PROPOSE_EDGE", edgeId, decision, edge);
    return clone(edge);
  }

  getEntity(id: string): GraphEntityV3 | undefined {
    const entity = this.#nodes.get(id);
    return entity ? clone(entity) : undefined;
  }

  getNeighbors(id: string): Array<{ edge: KnowledgeEdgeV3; entity: GraphEntityV3 }> {
    if (!this.#nodes.has(id)) throw new BiblioGraphError("ENTITY_NOT_FOUND", "La entidad no existe.");
    const result: Array<{ edge: KnowledgeEdgeV3; entity: GraphEntityV3 }> = [];
    for (const edge of this.#edges.values()) {
      const otherId = edge.sourceId === id ? edge.targetId : edge.targetId === id && edge.direction === "UNDIRECTED" ? edge.sourceId : undefined;
      if (otherId) {
        const entity = this.#nodes.get(otherId);
        if (entity) result.push({ edge: clone(edge), entity: clone(entity) });
      }
    }
    return result;
  }

  async promoteState(principalId: string, entityId: string, nextState: EntityState, expectedRevision: number, evidenceIds: string[] = []): Promise<GraphEntityV3> {
    const current = this.#nodes.get(entityId);
    if (!current) throw new BiblioGraphError("ENTITY_NOT_FOUND", "La entidad no existe.");
    if (current.temporal.revision !== expectedRevision) throw new BiblioGraphError("REVISION_CONFLICT", "La revisión esperada no coincide con la revisión vigente.");
    if (!STATE_SET.has(nextState)) throw new BiblioGraphError("ENTITY_STATE_INVALID", "Estado desconocido.");
    if (nextState === "VERIFIED" && evidenceIds.length === 0) throw new BiblioGraphError("VERIFICATION_EVIDENCE_REQUIRED", "VERIFIED exige referencias de evidencia.");
    if (nextState === "EVIDENCE_ANCHORED" && evidenceIds.length === 0) throw new BiblioGraphError("EVIDENCE_ANCHOR_REQUIRED", "EVIDENCE_ANCHORED exige referencias de evidencia.");
    for (const evidenceId of evidenceIds) {
      const evidence = this.#nodes.get(evidenceId);
      if (!evidence || !["EVIDENCE", "EVIDENCE_SPAN", "ASSESSMENT"].includes(evidence.kind)) {
        throw new BiblioGraphError("STATE_EVIDENCE_REFERENCE_INVALID", `La referencia ${evidenceId} no apunta a una entidad de evidencia registrada.`);
      }
    }
    const transitions: Record<EntityState, EntityState[]> = {
      DISCOVERED: ["IDENTIFIED", "REJECTED"],
      IDENTIFIED: ["DOCUMENTED", "REJECTED"],
      DOCUMENTED: ["EVIDENCE_ANCHORED", "CONTRADICTED", "RETRACTED", "REJECTED"],
      EVIDENCE_ANCHORED: ["VERIFIED", "CONTRADICTED", "RETRACTED", "REJECTED"],
      VERIFIED: ["CONTRADICTED", "RETRACTED"],
      CONTRADICTED: ["EVIDENCE_ANCHORED", "RETRACTED", "REJECTED"],
      RETRACTED: ["REJECTED"],
      REJECTED: [],
    };
    if (!transitions[current.state].includes(nextState)) {
      throw new BiblioGraphError("STATE_TRANSITION_INVALID", `La transición ${current.state} → ${nextState} no está permitida.`);
    }
    if (nextState === "VERIFIED" && current.kind !== "CLAIM" && current.kind !== "EVIDENCE" && current.kind !== "DOCUMENT") {
      throw new BiblioGraphError("VERIFICATION_KIND_RESTRICTED", "Esta política no permite marcar este tipo de entidad como VERIFIED.");
    }
    const decision = await this.#authorize(principalId, entityId, "graph.review");
    const now = isoNow();
    const updated: GraphEntityV3 = {
      ...current,
      state: nextState,
      evidenceIds: [...new Set([...current.evidenceIds, ...evidenceIds])],
      temporal: { ...current.temporal, updatedAtIso: now, revision: current.temporal.revision + 1, supersedesRevision: current.temporal.revision },
    };
    this.#nodes.set(entityId, updated);
    this.#recordAudit(principalId, "UPDATE_NODE_STATE", entityId, decision, { nextState, expectedRevision, evidenceIds });
    return clone(updated);
  }

  verifyAuditChain(): { valid: boolean; eventCount: number; errorCode?: string } {
    let previous: string | null = null;
    for (let index = 0; index < this.#audit.length; index += 1) {
      const event = this.#audit[index];
      const { eventHashSha256, ...unsigned } = event;
      if (event.sequence !== index + 1 || event.previousHashSha256 !== previous || digestEvent(unsigned) !== eventHashSha256) {
        return { valid: false, eventCount: index, errorCode: "AUDIT_CHAIN_INVALID" };
      }
      previous = eventHashSha256;
    }
    return { valid: true, eventCount: this.#audit.length };
  }

  async #authorize(principalId: string, resourceId: string, action: string): Promise<AuthorizationDecision> {
    if (!principalId.trim()) throw new BiblioGraphError("PRINCIPAL_REQUIRED", "principalId es obligatorio.");
    const decision = await this.#authorization.authorize({ principalId, resourceId, action, expectedPolicyVersion: this.#policyVersion });
    if (!decision || decision.principalId !== principalId || decision.resourceId !== resourceId || decision.action !== action) {
      throw new BiblioGraphError("AUTHORIZATION_DECISION_MISMATCH", "La frontera de autorización devolvió una decisión para otro principal, recurso o acción.");
    }
    if (!decision.decisionId || !decision.policyVersion || !validIso(decision.evaluatedAtIso)) {
      throw new BiblioGraphError("AUTHORIZATION_DECISION_INVALID", "La decisión de autorización no cumple el contrato.");
    }
    if (decision.policyVersion !== this.#policyVersion) throw new BiblioGraphError("POLICY_VERSION_MISMATCH", "La decisión usa una versión de política diferente.");
    if (decision.expiresAtIso && (!validIso(decision.expiresAtIso) || Date.parse(decision.expiresAtIso) <= Date.now())) {
      throw new BiblioGraphError("AUTHORIZATION_EXPIRED", "La decisión de autorización expiró.");
    }
    if (!decision.permitted) throw new BiblioGraphError("AUTHORIZATION_DENIED", "La política rechazó la operación.");
    return decision;
  }

  #recordAudit(principalId: string, action: string, resourceId: string, decision: AuthorizationDecision, payload: unknown): void {
    const unsigned: Omit<GraphAuditEvent, "eventHashSha256"> = {
      eventId: randomUUID(),
      sequence: this.#audit.length + 1,
      occurredAtIso: isoNow(),
      principalId,
      action,
      resourceId,
      decisionId: decision.decisionId,
      policyVersion: decision.policyVersion,
      payloadHashSha256: sha256(canonical(payload)),
      previousHashSha256: this.#audit.at(-1)?.eventHashSha256 ?? null,
    };
    this.#audit.push({ ...unsigned, eventHashSha256: digestEvent(unsigned) });
  }
}
