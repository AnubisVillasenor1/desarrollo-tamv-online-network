import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db as defaultDb } from "@/lib/db";
import { biblioGraphAuditEvents, biblioGraphEntities } from "@/lib/db/schema/biblio-graph";
import { ENTITY_KINDS } from "./core-v3";
import type { AuthorizationBoundary, AuthorizationDecision, EntityKind, GraphEntityV3 } from "./core-v3";

type Database = typeof defaultDb;

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}
function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") {
    const encoded = JSON.stringify(value);
    return encoded === undefined ? "null" : encoded;
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`).join(",")}}`;
}

export class BiblioGraphPersistenceError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BiblioGraphPersistenceError";
    this.code = code;
  }
}

/** Durable PostgreSQL adapter. Entity creation and audit receipt commit atomically. */
export class PostgresBiblioGraphStore {
  readonly #authorization: AuthorizationBoundary;
  readonly #policyVersion: string;
  readonly #database: Database;

  constructor(
    authorization: AuthorizationBoundary,
    policyVersion: string,
    database: Database = defaultDb,
  ) {
    if (!policyVersion.trim()) throw new BiblioGraphPersistenceError("POLICY_VERSION_REQUIRED", "policyVersion es obligatorio.");
    this.#authorization = authorization;
    this.#policyVersion = policyVersion;
    this.#database = database;
  }

  async registerEntity(input: {
    ownerId: string;
    principalId: string;
    id: string;
    kind: EntityKind;
    title: string;
    description?: string;
    identifiers?: Array<{ scheme: string; value: string }>;
    language?: string;
    tags?: string[];
    provenanceIds?: string[];
    evidenceIds?: string[];
  }): Promise<GraphEntityV3> {
    if (!input.ownerId.trim() || !input.principalId.trim() || !input.id.trim() || input.id.length > 256) {
      throw new BiblioGraphPersistenceError("ENTITY_INPUT_INVALID", "ownerId, principalId e id son obligatorios; id tiene un máximo de 256 caracteres.");
    }
    if (!(ENTITY_KINDS as readonly string[]).includes(input.kind)) throw new BiblioGraphPersistenceError("ENTITY_KIND_INVALID", "El tipo de entidad no está registrado en el esquema.");
    if (!input.title.trim() || input.title.length > 2_000) throw new BiblioGraphPersistenceError("ENTITY_TITLE_INVALID", "El título está vacío o excede 2000 caracteres.");
    if ((input.tags ?? []).length > 100 || (input.tags ?? []).some((tag) => !tag.trim() || tag.length > 128)) {
      throw new BiblioGraphPersistenceError("ENTITY_TAGS_INVALID", "Las etiquetas exceden los límites de esquema.");
    }
    if ((input.identifiers ?? []).some((item) => !item.scheme.trim() || !item.value.trim() || item.scheme.length > 64 || item.value.length > 1_024)) {
      throw new BiblioGraphPersistenceError("ENTITY_IDENTIFIERS_INVALID", "Uno o más identificadores son inválidos.");
    }
    if (input.description && input.description.length > 30_000) throw new BiblioGraphPersistenceError("ENTITY_DESCRIPTION_TOO_LARGE", "La descripción excede 30000 caracteres.");
    const decision = await this.#authorize(input.principalId, input.id, "graph.write_proposal");
    const now = new Date().toISOString();
    const entity: GraphEntityV3 = {
      schemaVersion: "3.0",
      id: input.id,
      kind: input.kind,
      title: input.title,
      ...(input.description ? { description: input.description } : {}),
      identifiers: input.identifiers ?? [],
      language: input.language ?? "und",
      tags: input.tags ?? [],
      state: "DISCOVERED",
      provenanceIds: input.provenanceIds ?? [],
      evidenceIds: input.evidenceIds ?? [],
      temporal: { createdAtIso: now, updatedAtIso: now, observedAtIso: now, revision: 1 },
    };

    try {
      return await this.#database.transaction(async (tx) => {
        // Per-owner transaction lock serializes audit sequence allocation.
        await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${input.ownerId}, 0))`);
        await tx.insert(biblioGraphEntities).values({
          id: entity.id,
          ownerId: input.ownerId,
          kind: entity.kind,
          state: entity.state,
          revision: entity.temporal.revision,
          payload: entity as unknown as Record<string, unknown>,
          createdAt: new Date(now),
          updatedAt: new Date(now),
        });

        const [last] = await tx.select({
          sequence: biblioGraphAuditEvents.sequence,
          eventHashSha256: biblioGraphAuditEvents.eventHashSha256,
        }).from(biblioGraphAuditEvents)
          .where(eq(biblioGraphAuditEvents.ownerId, input.ownerId))
          .orderBy(desc(biblioGraphAuditEvents.sequence))
          .limit(1);

        const unsigned = {
          eventId: randomUUID(),
          sequence: (last?.sequence ?? 0) + 1,
          occurredAtIso: now,
          principalId: input.principalId,
          action: "CREATE_NODE",
          resourceId: entity.id,
          decisionId: decision.decisionId,
          policyVersion: decision.policyVersion,
          payloadHashSha256: sha256(canonical(entity)),
          previousHashSha256: last?.eventHashSha256 ?? null,
        };
        await tx.insert(biblioGraphAuditEvents).values({
          eventId: unsigned.eventId,
          ownerId: input.ownerId,
          sequence: unsigned.sequence,
          principalId: unsigned.principalId,
          action: unsigned.action,
          resourceId: unsigned.resourceId,
          decisionId: unsigned.decisionId,
          policyVersion: unsigned.policyVersion,
          payloadHashSha256: unsigned.payloadHashSha256,
          previousHashSha256: unsigned.previousHashSha256,
          eventHashSha256: sha256(canonical(unsigned)),
          occurredAt: new Date(now),
          createdAt: new Date(now),
        });
        return entity;
      });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        throw new BiblioGraphPersistenceError("ENTITY_ALREADY_EXISTS", "El ID de entidad ya existe; no se sobrescribió.");
      }
      throw error;
    }
  }

  async getEntity(ownerId: string, principalId: string, entityId: string): Promise<GraphEntityV3 | null> {
    if (!ownerId.trim() || !principalId.trim() || !entityId.trim()) throw new BiblioGraphPersistenceError("ENTITY_LOOKUP_INVALID", "ownerId, principalId y entityId son obligatorios.");
    await this.#authorize(principalId, entityId, "graph.read");
    const [row] = await this.#database.select({ payload: biblioGraphEntities.payload })
      .from(biblioGraphEntities)
      .where(and(eq(biblioGraphEntities.id, entityId), eq(biblioGraphEntities.ownerId, ownerId)))
      .limit(1);
    return row ? structuredClone(row.payload) as unknown as GraphEntityV3 : null;
  }

  async #authorize(principalId: string, resourceId: string, action: string): Promise<AuthorizationDecision> {
    const decision = await this.#authorization.authorize({ principalId, resourceId, action, expectedPolicyVersion: this.#policyVersion });
    if (!decision || decision.principalId !== principalId || decision.resourceId !== resourceId || decision.action !== action) {
      throw new BiblioGraphPersistenceError("AUTHORIZATION_DECISION_MISMATCH", "La frontera de autorización devolvió una decisión para otra operación.");
    }
    if (!decision.permitted) throw new BiblioGraphPersistenceError("AUTHORIZATION_DENIED", "La política rechazó la operación.");
    if (decision.policyVersion !== this.#policyVersion) throw new BiblioGraphPersistenceError("POLICY_VERSION_MISMATCH", "La decisión usa una versión de política diferente.");
    if (!decision.decisionId || !Number.isFinite(Date.parse(decision.evaluatedAtIso))) {
      throw new BiblioGraphPersistenceError("AUTHORIZATION_DECISION_INVALID", "La decisión no cumple el contrato.");
    }
    if (decision.expiresAtIso && (!Number.isFinite(Date.parse(decision.expiresAtIso)) || Date.parse(decision.expiresAtIso) <= Date.now())) {
      throw new BiblioGraphPersistenceError("AUTHORIZATION_EXPIRED", "La decisión de autorización expiró.");
    }
    return decision;
  }
}
