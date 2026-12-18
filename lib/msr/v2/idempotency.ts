/**
 * Idempotencia de MSR v2.
 *
 * Esta implementación demuestra la semántica y sirve para un único proceso.
 * La garantía institucional exige una restricción UNIQUE en base de datos:
 *   UNIQUE (tenant_id, principal_id, idempotency_scope, idempotency_key)
 * Sin esa restricción, dos procesos pueden crear dos operaciones válidas a la
 * vez. El código no oculta esa limitación.
 */
import { MsrProblem } from "./errors.ts";

export interface IdempotencyEntry<T> {
  composite_key: string;
  tenant_id: string;
  principal_id: string;
  scope: string;
  key: string;
  request_digest: string;
  value: T;
  created_at: string;
}

export interface IdempotencyStore<T> {
  get(compositeKey: string): IdempotencyEntry<T> | undefined;
  put(entry: IdempotencyEntry<T>): void;
}

export class MemoryIdempotencyStore<T> implements IdempotencyStore<T> {
  private readonly entries = new Map<string, IdempotencyEntry<T>>();

  get(compositeKey: string): IdempotencyEntry<T> | undefined {
    const entry = this.entries.get(compositeKey);
    return entry ? structuredClone(entry) : undefined;
  }

  put(entry: IdempotencyEntry<T>): void {
    this.entries.set(entry.composite_key, structuredClone(entry));
  }
}

export type IdempotencyOutcome<T> =
  | { kind: "created"; entry: IdempotencyEntry<T> }
  | { kind: "replay"; entry: IdempotencyEntry<T> }
  | { kind: "conflict"; existing: IdempotencyEntry<T>; incoming_digest: string };

export interface IdempotencyInput {
  tenant_id: string;
  principal_id: string;
  scope: string;
  key: string;
  request_digest: string;
  now?: Date;
}

export function compositeIdempotencyKey(input: {
  tenant_id: string;
  principal_id: string;
  scope: string;
  key: string;
}): string {
  return `${input.tenant_id}\u0000${input.principal_id}\u0000${input.scope}\u0000${input.key}`;
}

function validate(input: IdempotencyInput): void {
  for (const [field, value] of [
    ["tenant_id", input.tenant_id],
    ["principal_id", input.principal_id],
    ["scope", input.scope],
    ["key", input.key],
  ] as const) {
    if (typeof value !== "string" || value.trim().length === 0) {
      throw new MsrProblem("INVALID_REQUEST", `${field} es obligatorio.`);
    }
  }
  if (input.key.length < 8 || input.key.length > 255) {
    throw new MsrProblem("INVALID_REQUEST", "La clave de idempotencia debe tener entre 8 y 255 caracteres.");
  }
  if (!/^sha256:[a-f0-9]{64}$/u.test(input.request_digest)) {
    throw new MsrProblem("INVALID_REQUEST", "request_digest debe ser sha256:<64 hex>.");
  }
}

/**
 * Ejecuta una creación como máximo una vez por clave compuesta.
 *
 * - Misma clave y mismo digest: devuelve el valor original (`replay`).
 * - Misma clave y digest distinto: `conflict`, sin sobrescribir.
 * - Clave nueva: ejecuta `create` y persiste (`created`).
 *
 * `create` debe ser síncrona para que la comprobación y la inserción no se
 * intercalen dentro del proceso. La atomicidad entre procesos no se resuelve
 * aquí; pertenece a la base de datos.
 */
export class IdempotencyRegistry<T> {
  private readonly store: IdempotencyStore<T>;

  constructor(store: IdempotencyStore<T> = new MemoryIdempotencyStore<T>()) {
    this.store = store;
  }

  execute(input: IdempotencyInput, create: () => T): IdempotencyOutcome<T> {
    validate(input);
    const compositeKey = compositeIdempotencyKey(input);
    const existing = this.store.get(compositeKey);
    if (existing) {
      if (existing.request_digest === input.request_digest) {
        return { kind: "replay", entry: existing };
      }
      return { kind: "conflict", existing, incoming_digest: input.request_digest };
    }
    const entry: IdempotencyEntry<T> = {
      composite_key: compositeKey,
      tenant_id: input.tenant_id,
      principal_id: input.principal_id,
      scope: input.scope,
      key: input.key,
      request_digest: input.request_digest,
      value: create(),
      created_at: (input.now ?? new Date()).toISOString(),
    };
    this.store.put(entry);
    return { kind: "created", entry };
  }

  get(input: Omit<IdempotencyInput, "request_digest" | "now">): IdempotencyEntry<T> | undefined {
    return this.store.get(compositeIdempotencyKey(input));
  }
}

/** Convierte un conflicto en el problema HTTP RFC 9457 correspondiente. */
export function assertIdempotent<T>(outcome: IdempotencyOutcome<T>): IdempotencyEntry<T> {
  if (outcome.kind === "conflict") {
    throw new MsrProblem(
      "IDEMPOTENCY_CONFLICT",
      "La misma clave de idempotencia se usó con un digest distinto.",
      { existing_digest: outcome.existing.request_digest, incoming_digest: outcome.incoming_digest },
    );
  }
  return outcome.entry;
}
