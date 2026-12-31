/**
 * MongoDB Atlas: archivo durable de turnos de conversación de Isabella.
 *
 * - Se usa como respaldo de memoria reciente cuando Mem0 no está disponible o
 *   no devuelve recuerdos, y como bitácora append-only de cada turno atendido.
 * - Sin MONGODB_URI el módulo queda `not_configured`; nunca finge persistencia.
 * - Todo texto se redacta antes de escribirse y los errores degradan sin romper
 *   la respuesta al usuario.
 */
import { sanitizeMemoryText } from "./mem0.ts";

export type MongoEnv = Readonly<Record<string, string | undefined>>;

export interface MongoConfig {
  uri: string;
  dbName: string;
}

export interface ArchivedTurn {
  userId: string;
  requestId: string;
  source: "isabella-chat" | "assistant";
  userMessage: string;
  assistantReply: string;
  model?: string | null;
  memoriesUsed: number;
  createdAt: Date;
}

export interface RecentTurn {
  userMessage: string;
  assistantReply: string;
  createdAt: string;
}

export type MongoStatus = "ok" | "not_configured" | "unavailable" | "timeout";

export interface MongoStoreResult {
  status: MongoStatus;
  stored?: boolean;
  latencyMs: number;
}

export interface MongoRecentResult {
  status: MongoStatus;
  turns: RecentTurn[];
  latencyMs: number;
}

export interface MongoCollectionLike {
  insertOne(document: Record<string, unknown>): Promise<unknown>;
  find(filter: Record<string, unknown>, options?: Record<string, unknown>): {
    sort(sort: Record<string, number>): {
      limit(limit: number): { toArray(): Promise<Array<Record<string, unknown>>> };
    };
  };
}

export interface MongoDbLike {
  collection(name: string): MongoCollectionLike;
  command(command: Record<string, unknown>): Promise<unknown>;
}

export type MongoDbFactory = (config: MongoConfig) => Promise<MongoDbLike>;

const TURNS_COLLECTION = "isabella_memory_turns";
const DEFAULT_TIMEOUT_MS = 3_000;
const PLACEHOLDER_PATTERN = /^(?:replace[-_ ]?with|your[-_ ]|change[-_ ]?me|example|placeholder|<[^>]+>)/iu;

export function resolveMongoConfig(env: MongoEnv = process.env): MongoConfig | null {
  if (env.TAMV_ISABELLA_MEMORY_ENABLED === "false") return null;
  const uri = env.MONGODB_URI?.trim() ?? "";
  if (!uri || PLACEHOLDER_PATTERN.test(uri)) return null;
  if (!/^mongodb(?:\+srv)?:\/\//iu.test(uri)) return null;
  const rawDb = env.MONGODB_DB_NAME?.trim();
  const dbName = rawDb && /^[A-Za-z0-9_-]{1,64}$/u.test(rawDb) ? rawDb : "tamv";
  return { uri, dbName };
}

export function isMongoConfigured(env: MongoEnv = process.env): boolean {
  return resolveMongoConfig(env) !== null;
}

export function parseMongoTimeoutMs(env: MongoEnv = process.env): number {
  const raw = env.TAMV_MONGO_TIMEOUT_MS?.trim();
  if (!raw || !/^[0-9]+$/u.test(raw)) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed >= 500 && parsed <= 15_000 ? parsed : DEFAULT_TIMEOUT_MS;
}

interface MongoGlobalCache {
  tamvMongoClientPromise?: Promise<{ db: MongoDbLike; close?: () => Promise<void> }>;
  tamvMongoKey?: string;
}
const globalForMongo = globalThis as typeof globalThis & MongoGlobalCache;

async function defaultDbFactory(config: MongoConfig): Promise<MongoDbLike> {
  const mod = await import("mongodb");
  const MongoClient = (mod as unknown as { MongoClient: new (uri: string, options?: Record<string, unknown>) => {
    connect(): Promise<unknown>;
    db(name: string): unknown;
  } }).MongoClient;
  const client = new MongoClient(config.uri, {
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    maxPoolSize: 5,
  });
  await client.connect();
  return client.db(config.dbName) as MongoDbLike;
}

async function getDb(config: MongoConfig, factory?: MongoDbFactory): Promise<MongoDbLike> {
  if (factory) return await factory(config);
  const key = `${config.dbName}`;
  if (!globalForMongo.tamvMongoClientPromise || globalForMongo.tamvMongoKey !== key) {
    globalForMongo.tamvMongoKey = key;
    globalForMongo.tamvMongoClientPromise = defaultDbFactory(config).then((db) => ({ db }));
  }
  try {
    const entry = await globalForMongo.tamvMongoClientPromise;
    return entry.db;
  } catch (error) {
    globalForMongo.tamvMongoClientPromise = undefined;
    throw error;
  }
}

class MongoTimeoutError extends Error {
  override readonly name = "MongoTimeoutError";
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new MongoTimeoutError("mongo_timeout")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface MongoRuntimeOptions {
  env?: MongoEnv;
  dbFactory?: MongoDbFactory;
  timeoutMs?: number;
  config?: MongoConfig | null;
}

export async function archiveMemoryTurn(
  turn: Omit<ArchivedTurn, "createdAt"> & { createdAt?: Date },
  options: MongoRuntimeOptions = {},
): Promise<MongoStoreResult> {
  const started = Date.now();
  const env = options.env ?? process.env;
  const config = options.config === undefined ? resolveMongoConfig(env) : options.config;
  if (!config) return { status: "not_configured", stored: false, latencyMs: 0 };
  const userId = turn.userId.trim();
  const userMessage = sanitizeMemoryText(turn.userMessage);
  const assistantReply = sanitizeMemoryText(turn.assistantReply);
  if (!userId || !userMessage || !assistantReply) {
    return { status: "unavailable", stored: false, latencyMs: 0 };
  }
  const timeoutMs = options.timeoutMs ?? parseMongoTimeoutMs(env);
  try {
    const db = await withTimeout(getDb(config, options.dbFactory), timeoutMs);
    await withTimeout(
      db.collection(TURNS_COLLECTION).insertOne({
        userId,
        requestId: turn.requestId.slice(0, 128),
        source: turn.source,
        userMessage,
        assistantReply,
        model: typeof turn.model === "string" ? turn.model.slice(0, 200) : null,
        memoriesUsed: Number.isSafeInteger(turn.memoriesUsed) && turn.memoriesUsed >= 0 ? turn.memoriesUsed : 0,
        createdAt: turn.createdAt ?? new Date(),
      }),
      timeoutMs,
    );
    return { status: "ok", stored: true, latencyMs: Date.now() - started };
  } catch (error) {
    return {
      status: error instanceof MongoTimeoutError ? "timeout" : "unavailable",
      stored: false,
      latencyMs: Date.now() - started,
    };
  }
}

export async function findRecentTurns(
  userId: string,
  limit = 3,
  options: MongoRuntimeOptions = {},
): Promise<MongoRecentResult> {
  const started = Date.now();
  const env = options.env ?? process.env;
  const config = options.config === undefined ? resolveMongoConfig(env) : options.config;
  const trimmedUser = userId.trim();
  if (!trimmedUser || !config) return { status: "not_configured", turns: [], latencyMs: 0 };
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 10);
  const timeoutMs = options.timeoutMs ?? parseMongoTimeoutMs(env);
  try {
    const db = await withTimeout(getDb(config, options.dbFactory), timeoutMs);
    const docs = await withTimeout(
      db.collection(TURNS_COLLECTION)
        .find({ userId: trimmedUser }, { projection: { _id: 0, userMessage: 1, assistantReply: 1, createdAt: 1 } })
        .sort({ createdAt: -1 })
        .limit(safeLimit)
        .toArray(),
      timeoutMs,
    );
    const turns: RecentTurn[] = [];
    for (const doc of docs) {
      const userMessage = sanitizeMemoryText(doc.userMessage, 400);
      const assistantReply = sanitizeMemoryText(doc.assistantReply, 400);
      if (!userMessage || !assistantReply) continue;
      const createdAt = doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt ?? "");
      turns.push({ userMessage, assistantReply, createdAt });
    }
    return { status: "ok", turns, latencyMs: Date.now() - started };
  } catch (error) {
    return {
      status: error instanceof MongoTimeoutError ? "timeout" : "unavailable",
      turns: [],
      latencyMs: Date.now() - started,
    };
  }
}

export async function probeMongoReadiness(options: MongoRuntimeOptions = {}): Promise<boolean> {
  const env = options.env ?? process.env;
  const config = options.config === undefined ? resolveMongoConfig(env) : options.config;
  if (!config) return false;
  try {
    const timeoutMs = options.timeoutMs ?? parseMongoTimeoutMs(env);
    const db = await withTimeout(getDb(config, options.dbFactory), timeoutMs);
    await withTimeout(db.command({ ping: 1 }), timeoutMs);
    return true;
  } catch {
    return false;
  }
}

/** Convierte turnos recientes de Atlas en recuerdos textuales para el contexto del modelo. */
export function recentTurnsToMemories(turns: readonly RecentTurn[]): string[] {
  const memories: string[] = [];
  for (const turn of [...turns].reverse()) {
    const userMessage = sanitizeMemoryText(turn.userMessage, 300);
    const assistantReply = sanitizeMemoryText(turn.assistantReply, 300);
    if (!userMessage || !assistantReply) continue;
    memories.push(`El usuario dijo: ${userMessage} | Isabella respondió: ${assistantReply}`);
    if (memories.length >= 3) break;
  }
  return memories;
}
