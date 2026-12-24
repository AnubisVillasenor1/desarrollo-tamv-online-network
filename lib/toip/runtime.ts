/**
 * Cableado de TOIP en runtime.
 *
 * - Con URL PostgreSQL configurada (`DATABASE_URL`/`POSTGRES_URL`/...): usa
 *   `PostgresToipStore`, BookPI PostgreSQL real y anclaje en la tabla
 *   `toip_checkpoints` (migración 0066).
 * - Sin base de datos: en desarrollo usa un almacén en memoria (no durable) y
 *   un anclaje simulado marcado como tal; en producción falla cerrado.
 * - La clave del operador del log se toma de `TOIP_LOG_SEED_B64`. Si falta en
 *   producción, las rutas que firman puntos de control fallan cerrado; en
 *   desarrollo se usa una clave efímera por proceso, marcada como tal.
 */
import { Signer } from "./records.ts";
import { parseSeedBase64 } from "./crypto.ts";
import { ToipError } from "./errors.ts";
import { MemoryToipStore, type ToipStore } from "./store.ts";
import { ToipService } from "./service.ts";
import { PostgresBookpiToipAdapter } from "./adapters/bookpi.ts";
import { PostgresJournalAnchorAdapter } from "./adapters/msr.ts";
import { NullBookpiAdapter, SimulatedAnchorAdapter, type ToipAnchorAdapter, type ToipBookpiAdapter } from "./adapters/types.ts";
import { resolveDatabaseUrl } from "../db/database-url.ts";

export const TOIP_OPERATOR_ISSUER_ID = "toip-log-operator";

export class ToipConfigurationError extends ToipError {
  constructor(message: string) {
    super(message);
    this.name = "ToipConfigurationError";
  }
}

export interface ToipOperatorSigner {
  signer: Signer;
  mode: "configured" | "ephemeral";
}

export function resolveToipOperatorSigner(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ToipOperatorSigner {
  const configured = env.TOIP_LOG_SEED_B64?.trim();
  if (configured) {
    const seed = parseSeedBase64(configured);
    return { signer: Signer.fromSeed(TOIP_OPERATOR_ISSUER_ID, seed), mode: "configured" };
  }
  if (env.NODE_ENV === "production") {
    throw new ToipConfigurationError("TOIP_LOG_SEED_B64 no está configurado.");
  }
  return { signer: new Signer(TOIP_OPERATOR_ISSUER_ID), mode: "ephemeral" };
}

export interface ToipRuntime {
  service: ToipService;
  persistence: "postgres" | "memory";
  operator: "configured" | "ephemeral";
  storeKind: ToipStore["kind"];
}

type RuntimeGlobal = typeof globalThis & { __tamvToipRuntime?: Promise<ToipRuntime> };

async function createRuntime(): Promise<ToipRuntime> {
  const operator = resolveToipOperatorSigner(process.env);
  const databaseUrl = resolveDatabaseUrl(process.env);

  if (databaseUrl) {
    const { pool } = await import("../db/pool.ts");
    const store = new (await import("./postgres-store.ts")).PostgresToipStore(pool);
    const bookpi: ToipBookpiAdapter = new PostgresBookpiToipAdapter(pool);
    const anchor: ToipAnchorAdapter = new PostgresJournalAnchorAdapter();
    const service = new ToipService({ store, logSigner: operator.signer, bookpi, anchor });
    await service.initialize();
    return { service, persistence: "postgres", operator: operator.mode, storeKind: store.kind };
  }

  if (process.env.NODE_ENV === "production") {
    throw new ToipConfigurationError(
      "No hay base de datos configurada para el registro de procedencia TOIP (DATABASE_URL/POSTGRES_URL).",
    );
  }

  const store = new MemoryToipStore();
  const service = new ToipService({
    store,
    logSigner: operator.signer,
    bookpi: new NullBookpiAdapter(),
    anchor: new SimulatedAnchorAdapter(),
  });
  await service.initialize();
  return { service, persistence: "memory", operator: operator.mode, storeKind: store.kind };
}

export function getToipRuntime(): Promise<ToipRuntime> {
  const globalStore = globalThis as RuntimeGlobal;
  if (!globalStore.__tamvToipRuntime) {
    globalStore.__tamvToipRuntime = createRuntime().catch((error) => {
      delete globalStore.__tamvToipRuntime;
      throw error;
    });
  }
  return globalStore.__tamvToipRuntime;
}
