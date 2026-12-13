/**
 * MSR-F v2 · oráculo local de tokens.
 *
 * El oráculo es un planificador y *rate-limiter* local: reduce la contención y
 * emite como máximo un hijo por `(federación, padre)` en el carril fuerte y
 * hasta `k` hijos en el carril eventual. **No es fuente de verdad**: un hijo sin
 * certificado de quórum sigue siendo inválido aunque el oráculo lo autorice.
 *
 * La seguridad contra forks no depende de esta tabla: depende del voto bloqueado
 * (`msr_v2_votes`). Una reserva del oráculo tampoco es un recibo certificado; es
 * solo una promesa local de no reutilizar el padre.
 *
 * Estado: implementación y pruebas con almacén en memoria. El adaptador
 * PostgreSQL está escrito contra las tablas de la migración 0033, pero no se ha
 * ejecutado contra un PostgreSQL real en este checkout.
 */
import { randomUUID } from "node:crypto";

import { canonicalJson, sha256Hex } from "./canonical.ts";

export type Lane = "strong_k1" | "eventual_kn";
export type PolicyDecision = "ALLOW" | "DENY";
export interface PolicyEvaluation {
  decision: PolicyDecision;
  reason: string;
}

export interface Token {
  id: string;
  federationId: number;
  parentHash: string;
  lane: Lane;
  k: number;
  actor: string;
  expiresAt: string;
}

export type ConsumeResult =
  | "OK"
  | "FORK_LIMIT"
  | "EXPIRED"
  | "NOT_FOUND"
  | "PARENT_MISMATCH"
  | "INVALID_INPUT";

export interface PolicyInput {
  federationId: number;
  parentHash: string;
  lane: Lane;
  actor: string;
}

export interface TokenOracleOptions {
  policyCheck(
    input: PolicyInput,
  ): PolicyEvaluation | Promise<PolicyEvaluation>;
  /** Tiempo de vida de un token. Por defecto 30 s. */
  ttlMs?: number;
  /** Hijos permitidos por padre en el carril eventual. Por defecto 4. */
  eventualK?: number;
}

export interface TokenRow {
  federationId: number;
  parentHash: string;
  lane: Lane;
  maxForksK: number;
  expired: boolean;
  consumedAt: string | null;
  consumedChildHash: string | null;
}

export interface NewToken {
  id: string;
  federationId: number;
  parentHash: string;
  lane: Lane;
  maxForksK: number;
  actor: string;
  ttlMs: number;
}

export interface ReservationInput {
  tokenId: string;
  federationId: number;
  parentHash: string;
  childHash: string;
  lane: Lane;
  maxForksK: number;
  epoch: number | null;
  certSha256: string | null;
}

/**
 * Operaciones que el oráculo necesita dentro de **una sola** transacción. El
 * adaptador PostgreSQL las implementa con SQL; el almacén en memoria las imita
 * para probar la lógica sin base de datos.
 */
export interface OracleTransaction {
  parentExists(federationId: number, parentHash: string): Promise<boolean>;
  deleteExpiredTokens(federationId: number, parentHash: string): Promise<void>;
  insertToken(token: NewToken): Promise<{ expiresAt: string } | null>;
  lockParent(federationId: number, parentHash: string): Promise<void>;
  countReservations(
    federationId: number,
    parentHash: string,
    lane: Lane,
  ): Promise<number>;
  loadTokenForUpdate(tokenId: string): Promise<TokenRow | null>;
  deleteToken(tokenId: string): Promise<void>;
  insertReservation(reservation: ReservationInput): Promise<boolean>;
  markTokenConsumed(tokenId: string, childHash: string): Promise<void>;
}

export interface OracleStore {
  transaction<T>(fn: (tx: OracleTransaction) => Promise<T>): Promise<T>;
  reapExpiredTokens(): Promise<number>;
}

export interface PgQueryResult<T> {
  rows: T[];
  rowCount: number | null;
}
export interface PgClient {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<PgQueryResult<T>>;
  release(): void;
}
export interface PgPool {
  connect(): Promise<PgClient>;
}

const HASH = /^[0-9a-f]{64}$/u;
const MAX_ID_LENGTH = 128;

export function computeChildReceiptHash(
  input: {
    federationId: number;
    parentHash: string;
    lane: Lane;
    actor: string;
    payloadHash: string;
    seq: number;
  },
): string {
  return sha256Hex(canonicalJson({ v: 2, ...input }));
}

function validFederation(value: unknown): value is number {
  return Number.isSafeInteger(value) && Number(value) >= 1;
}

function validParent(value: unknown): value is string {
  return value === "genesis" || (typeof value === "string" && HASH.test(value));
}

function validActor(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_ID_LENGTH
  );
}

function validLane(value: unknown): value is Lane {
  return value === "strong_k1" || value === "eventual_kn";
}

export class TokenOracle {
  readonly #store: OracleStore;
  readonly #options: TokenOracleOptions;

  constructor(store: OracleStore, options: TokenOracleOptions) {
    this.#store = store;
    this.#options = options;
  }

  async getToken(
    federationId: number,
    parentHash: string,
    lane: Lane,
    actor: string,
    ttlMs?: number,
  ): Promise<Token | "DENY"> {
    if (!validFederation(federationId) || !validParent(parentHash) || !validLane(lane) || !validActor(actor)) {
      return "DENY";
    }
    const requestedTtl = ttlMs ?? this.#options.ttlMs ?? 30_000;
    const eventualK = this.#options.eventualK ?? 4;
    if (!Number.isFinite(requestedTtl) || requestedTtl <= 0 || !Number.isSafeInteger(eventualK) || eventualK < 1) {
      return "DENY";
    }

    const evaluation = await this.#options.policyCheck({ federationId, parentHash, lane, actor });
    if (evaluation.decision !== "ALLOW") return "DENY";

    const k = lane === "strong_k1" ? 1 : eventualK;
    const id = `tok_${randomUUID()}`;

    return this.#store.transaction(async (tx) => {
      if (!(await tx.parentExists(federationId, parentHash))) return "DENY" as const;
      await tx.deleteExpiredTokens(federationId, parentHash);

      if (lane === "eventual_kn") {
        await tx.lockParent(federationId, parentHash);
        if ((await tx.countReservations(federationId, parentHash, lane)) >= k) {
          return "DENY" as const;
        }
      }

      const inserted = await tx.insertToken({
        id,
        federationId,
        parentHash,
        lane,
        maxForksK: k,
        actor,
        ttlMs: Math.max(0.1, requestedTtl),
      });
      if (!inserted) return "DENY" as const;

      return {
        id,
        federationId,
        parentHash,
        lane,
        k,
        actor,
        expiresAt: inserted.expiresAt,
      };
    });
  }

  async consumeToken(
    token: Token,
    childHash: string,
    cert?: { sha256: string; epoch: number },
  ): Promise<ConsumeResult> {
    if (
      !token ||
      !validFederation(token.federationId) ||
      !validParent(token.parentHash) ||
      !validLane(token.lane) ||
      !validActor(token.actor) ||
      typeof token.id !== "string" ||
      token.id.length === 0 ||
      token.id.length > MAX_ID_LENGTH ||
      !HASH.test(childHash)
    ) {
      return "INVALID_INPUT";
    }
    if (
      cert &&
      (!HASH.test(cert.sha256) ||
        !Number.isSafeInteger(cert.epoch) ||
        cert.epoch < 0)
    ) {
      return "INVALID_INPUT";
    }

    return this.#store.transaction(async (tx) => {
      const row = await tx.loadTokenForUpdate(token.id);
      if (!row) return "NOT_FOUND" as const;
      if (
        row.parentHash !== token.parentHash ||
        row.federationId !== token.federationId ||
        row.lane !== token.lane
      ) {
        return "PARENT_MISMATCH" as const;
      }
      if (row.consumedAt !== null) {
        return row.consumedChildHash === childHash ? ("OK" as const) : ("FORK_LIMIT" as const);
      }
      if (row.expired) {
        await tx.deleteToken(token.id);
        return "EXPIRED" as const;
      }

      if (row.lane === "eventual_kn") {
        await tx.lockParent(row.federationId, row.parentHash);
        if ((await tx.countReservations(row.federationId, row.parentHash, row.lane)) >= row.maxForksK) {
          return "FORK_LIMIT" as const;
        }
      }

      const reserved = await tx.insertReservation({
        tokenId: token.id,
        federationId: row.federationId,
        parentHash: row.parentHash,
        childHash,
        lane: row.lane,
        maxForksK: row.maxForksK,
        epoch: cert?.epoch ?? null,
        certSha256: cert?.sha256 ?? null,
      });
      if (!reserved) return "FORK_LIMIT" as const;

      await tx.markTokenConsumed(token.id, childHash);
      return "OK" as const;
    });
  }

  reapExpiredTokens(): Promise<number> {
    return this.#store.reapExpiredTokens();
  }
}

interface StoredToken {
  id: string;
  federationId: number;
  parentHash: string;
  lane: Lane;
  maxForksK: number;
  actor: string;
  issuedAt: number;
  expiresAt: number;
  consumedAt: number | null;
  consumedChildHash: string | null;
}

interface StoredReservation extends ReservationInput {
  createdAt: number;
}

/**
 * Almacén en memoria para pruebas y para una sola instancia sin PostgreSQL.
 * No ofrece aislamiento entre procesos ni durabilidad: no debe usarse como
 * fuente de verdad en un despliegue federado.
 */
export class MemoryOracleStore implements OracleStore, OracleTransaction {
  readonly #tokens = new Map<string, StoredToken>();
  readonly #reservations: StoredReservation[] = [];
  readonly #knownParents = new Set<string>();
  readonly #now: () => number;

  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  registerParent(federationId: number, parentHash: string): void {
    this.#knownParents.add(`${federationId}:${parentHash}`);
  }

  async transaction<T>(fn: (tx: OracleTransaction) => Promise<T>): Promise<T> {
    return fn(this);
  }

  async parentExists(federationId: number, parentHash: string): Promise<boolean> {
    return (
      parentHash === "genesis" ||
      this.#knownParents.has(`${federationId}:${parentHash}`)
    );
  }

  async deleteExpiredTokens(federationId: number, parentHash: string): Promise<void> {
    const now = this.#now();
    for (const [id, token] of this.#tokens) {
      if (
        token.federationId === federationId &&
        token.parentHash === parentHash &&
        token.consumedAt === null &&
        token.expiresAt <= now
      ) {
        this.#tokens.delete(id);
      }
    }
  }

  async insertToken(token: NewToken): Promise<{ expiresAt: string } | null> {
    if (token.lane === "strong_k1") {
      for (const existing of this.#tokens.values()) {
        if (
          existing.federationId === token.federationId &&
          existing.parentHash === token.parentHash &&
          existing.lane === "strong_k1"
        ) {
          return null;
        }
      }
    }
    const now = this.#now();
    const expiresAt = now + token.ttlMs;
    this.#tokens.set(token.id, {
      id: token.id,
      federationId: token.federationId,
      parentHash: token.parentHash,
      lane: token.lane,
      maxForksK: token.maxForksK,
      actor: token.actor,
      issuedAt: now,
      expiresAt,
      consumedAt: null,
      consumedChildHash: null,
    });
    return { expiresAt: new Date(expiresAt).toISOString() };
  }

  async lockParent(): Promise<void> {
    // El almacén en memoria se ejecuta en un solo proceso: no hay carrera que bloquear.
  }

  async countReservations(
    federationId: number,
    parentHash: string,
    lane: Lane,
  ): Promise<number> {
    return this.#reservations.filter(
      (reservation) =>
        reservation.federationId === federationId &&
        reservation.parentHash === parentHash &&
        reservation.lane === lane,
    ).length;
  }

  async loadTokenForUpdate(tokenId: string): Promise<TokenRow | null> {
    const token = this.#tokens.get(tokenId);
    if (!token) return null;
    return {
      federationId: token.federationId,
      parentHash: token.parentHash,
      lane: token.lane,
      maxForksK: token.maxForksK,
      expired: token.expiresAt <= this.#now(),
      consumedAt: token.consumedAt === null ? null : new Date(token.consumedAt).toISOString(),
      consumedChildHash: token.consumedChildHash,
    };
  }

  async deleteToken(tokenId: string): Promise<void> {
    const token = this.#tokens.get(tokenId);
    if (!token || token.consumedAt !== null) return;
    this.#tokens.delete(tokenId);
  }

  async insertReservation(reservation: ReservationInput): Promise<boolean> {
    for (const existing of this.#reservations) {
      if (existing.childHash === reservation.childHash) return false;
      if (
        reservation.lane === "strong_k1" &&
        existing.lane === "strong_k1" &&
        existing.federationId === reservation.federationId &&
        existing.parentHash === reservation.parentHash
      ) {
        return false;
      }
    }
    this.#reservations.push({ ...reservation, createdAt: this.#now() });
    this.registerParent(reservation.federationId, reservation.childHash);
    return true;
  }

  async markTokenConsumed(tokenId: string, childHash: string): Promise<void> {
    const token = this.#tokens.get(tokenId);
    if (!token || token.consumedAt !== null) return;
    token.consumedAt = this.#now();
    token.consumedChildHash = childHash;
  }

  async reapExpiredTokens(): Promise<number> {
    const now = this.#now();
    let removed = 0;
    for (const [id, token] of this.#tokens) {
      if (token.consumedAt === null && token.expiresAt <= now) {
        this.#tokens.delete(id);
        removed += 1;
      }
    }
    return removed;
  }
}

/** Adaptador PostgreSQL de la migración 0033. Requiere una conexión dedicada por transacción. */
export class PostgresOracleStore implements OracleStore {
  readonly #pool: PgPool;

  constructor(pool: PgPool) {
    this.#pool = pool;
  }

  async transaction<T>(fn: (tx: OracleTransaction) => Promise<T>): Promise<T> {
    const client = await this.#pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(new PostgresOracleTransaction(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // La conexión ya está rota; el error original es el relevante.
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async reapExpiredTokens(): Promise<number> {
    const client = await this.#pool.connect();
    try {
      const result = await client.query(
        `DELETE FROM public.msr_v2_oracle_tokens
          WHERE consumed_at IS NULL AND expires_at <= clock_timestamp()`,
      );
      return result.rowCount ?? 0;
    } finally {
      client.release();
    }
  }
}

class PostgresOracleTransaction implements OracleTransaction {
  readonly #client: PgClient;

  constructor(client: PgClient) {
    this.#client = client;
  }

  async parentExists(federationId: number, parentHash: string): Promise<boolean> {
    if (parentHash === "genesis") return true;
    const result = await this.#client.query<{ known: boolean }>(
      `SELECT EXISTS (
                SELECT 1 FROM public.msr_v2_receipt_edges
                 WHERE federation_id = $1 AND child_hash = $2
               ) OR EXISTS (
                SELECT 1 FROM public.msr_v2_oracle_reservations
                 WHERE federation_id = $1 AND child_hash = $2
               ) AS known`,
      [federationId, parentHash],
    );
    return result.rows[0]?.known === true;
  }

  async deleteExpiredTokens(federationId: number, parentHash: string): Promise<void> {
    await this.#client.query(
      `DELETE FROM public.msr_v2_oracle_tokens
        WHERE federation_id = $1 AND parent_hash = $2
          AND consumed_at IS NULL AND expires_at <= clock_timestamp()`,
      [federationId, parentHash],
    );
  }

  async insertToken(token: NewToken): Promise<{ expiresAt: string } | null> {
    const ttlSeconds = token.ttlMs / 1000;
    if (token.lane === "strong_k1") {
      const result = await this.#client.query<{ expires_at: Date | string }>(
        `INSERT INTO public.msr_v2_oracle_tokens
           (id, federation_id, parent_hash, lane, max_forks_k, actor, expires_at)
         VALUES ($1, $2, $3, 'strong_k1', 1, $4, clock_timestamp() + make_interval(secs => $5))
         ON CONFLICT (federation_id, parent_hash) WHERE lane = 'strong_k1' DO NOTHING
         RETURNING expires_at`,
        [token.id, token.federationId, token.parentHash, token.actor, ttlSeconds],
      );
      const row = result.rows[0];
      return row ? { expiresAt: new Date(row.expires_at).toISOString() } : null;
    }

    const result = await this.#client.query<{ expires_at: Date | string }>(
      `INSERT INTO public.msr_v2_oracle_tokens
         (id, federation_id, parent_hash, lane, max_forks_k, actor, expires_at)
       VALUES ($1, $2, $3, 'eventual_kn', $4, $5, clock_timestamp() + make_interval(secs => $6))
       RETURNING expires_at`,
      [token.id, token.federationId, token.parentHash, token.maxForksK, token.actor, ttlSeconds],
    );
    const row = result.rows[0];
    return row ? { expiresAt: new Date(row.expires_at).toISOString() } : null;
  }

  async lockParent(federationId: number, parentHash: string): Promise<void> {
    await this.#client.query(
      "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`msr:${federationId}:${parentHash}`],
    );
  }

  async countReservations(
    federationId: number,
    parentHash: string,
    lane: Lane,
  ): Promise<number> {
    const result = await this.#client.query<{ n: string }>(
      `SELECT count(*) AS n
         FROM public.msr_v2_oracle_reservations
        WHERE federation_id = $1 AND parent_hash = $2 AND lane = $3`,
      [federationId, parentHash, lane],
    );
    return Number(result.rows[0]?.n ?? 0);
  }

  async loadTokenForUpdate(tokenId: string): Promise<TokenRow | null> {
    const result = await this.#client.query<{
      federation_id: number;
      parent_hash: string;
      lane: Lane;
      max_forks_k: number;
      expired: boolean;
      consumed_at: Date | string | null;
      consumed_child_hash: string | null;
    }>(
      `SELECT federation_id, parent_hash, lane, max_forks_k,
              (expires_at <= clock_timestamp()) AS expired,
              consumed_at, consumed_child_hash
         FROM public.msr_v2_oracle_tokens
        WHERE id = $1
        FOR UPDATE`,
      [tokenId],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      federationId: Number(row.federation_id),
      parentHash: row.parent_hash,
      lane: row.lane,
      maxForksK: Number(row.max_forks_k),
      expired: row.expired,
      consumedAt: row.consumed_at === null ? null : new Date(row.consumed_at).toISOString(),
      consumedChildHash: row.consumed_child_hash,
    };
  }

  async deleteToken(tokenId: string): Promise<void> {
    await this.#client.query(
      "DELETE FROM public.msr_v2_oracle_tokens WHERE id = $1 AND consumed_at IS NULL",
      [tokenId],
    );
  }

  async insertReservation(reservation: ReservationInput): Promise<boolean> {
    const result = await this.#client.query(
      `INSERT INTO public.msr_v2_oracle_reservations
         (token_id, federation_id, parent_hash, child_hash, lane, max_forks_k, epoch, cert_sha256)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT DO NOTHING`,
      [
        reservation.tokenId,
        reservation.federationId,
        reservation.parentHash,
        reservation.childHash,
        reservation.lane,
        reservation.maxForksK,
        reservation.epoch,
        reservation.certSha256,
      ],
    );
    return result.rowCount === 1;
  }

  async markTokenConsumed(tokenId: string, childHash: string): Promise<void> {
    await this.#client.query(
      `UPDATE public.msr_v2_oracle_tokens
          SET consumed_at = clock_timestamp(), consumed_child_hash = $2
        WHERE id = $1 AND consumed_at IS NULL`,
      [tokenId, childHash],
    );
  }
}
