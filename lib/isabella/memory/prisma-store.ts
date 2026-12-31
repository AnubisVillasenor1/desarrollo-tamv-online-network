/**
 * Prisma/PostgreSQL: auditoria durable de operaciones de memoria de Isabella.
 *
 * - Solo persiste metadatos y digests SHA-256; nunca el texto del usuario ni la respuesta.
 * - Sin URL Postgres valida queda `not_configured`; nunca simula persistencia.
 * - Usa el cliente generado en lib/generated/prisma con @prisma/adapter-pg (driver pg).
 */
import { createHash, randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.ts";
import { sanitizeMemoryText } from "./mem0.ts";

export type PrismaEnv = Readonly<Record<string, string | undefined>>;
export type PrismaStatus = "ok" | "not_configured" | "unavailable" | "timeout";

export interface PrismaMemoryEventInput {
  userId: string;
  requestId: string;
  source: "isabella-chat" | "assistant";
  provider: "mem0" | "mongodb";
  status: string;
  userMessage?: string;
  assistantReply?: string;
  model?: string | null;
  memoriesUsed?: number;
  latencyMs?: number;
  metadata?: Record<string, unknown>;
}

export interface PrismaMemoryEventResult {
  status: PrismaStatus;
  stored: boolean;
  latencyMs: number;
}

export interface PrismaMemoryEventDelegateLike {
  create(args: { data: Record<string, unknown> }): Promise<unknown>;
  count?(args?: { where?: Record<string, unknown> }): Promise<number>;
}

export interface PrismaClientLike {
  isabellaMemoryEvent: PrismaMemoryEventDelegateLike;
}

export type PrismaClientFactory = (url: string) => PrismaClientLike | Promise<PrismaClientLike>;

const DEFAULT_TIMEOUT_MS = 2_000;
const PLACEHOLDER_PATTERN = /^(?:replace[-_ ]?with|your[-_ ]|change[-_ ]?me|example|placeholder|<[^>]+>)/iu;
const PG_URL_PATTERN = /^postgres(?:ql)?:\/\//iu;
const STATUS_SAFE = /^[a-z_]{1,32}$/u;

export function resolvePrismaDatabaseUrl(env: PrismaEnv = process.env): string | null {
  if (env.TAMV_ISABELLA_MEMORY_ENABLED === "false") return null;
  const candidates = [
    env.PRISMA_DATABASE_URL,
    env.DATABASE_URL,
    env.POSTGRES_PRISMA_URL,
    env.POSTGRES_URL,
    env.POSTGRES_URL_NON_POOLING,
  ];
  for (const raw of candidates) {
    const value = raw?.trim() ?? "";
    if (!value || PLACEHOLDER_PATTERN.test(value) || !PG_URL_PATTERN.test(value)) continue;
    return value;
  }
  return null;
}

export function isPrismaConfigured(env: PrismaEnv = process.env): boolean {
  return resolvePrismaDatabaseUrl(env) !== null;
}

export function parsePrismaTimeoutMs(env: PrismaEnv = process.env): number {
  const raw = env.TAMV_PRISMA_AUDIT_TIMEOUT_MS?.trim();
  if (!raw || !/^[0-9]+$/u.test(raw)) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) && parsed >= 200 && parsed <= 15_000 ? parsed : DEFAULT_TIMEOUT_MS;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

class PrismaTimeoutError extends Error {
  override readonly name = "PrismaTimeoutError";
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new PrismaTimeoutError("prisma_timeout")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

interface PrismaGlobalCache {
  tamvPrismaClientPromise?: Promise<{ client: PrismaClientLike }>;
  tamvPrismaKey?: string;
}

const globalForPrisma = globalThis as typeof globalThis & PrismaGlobalCache;

async function defaultClientFactory(url: string): Promise<PrismaClientLike> {
  const adapter = new PrismaPg({ connectionString: url });
  const client = new PrismaClient({ adapter });
  return client as unknown as PrismaClientLike;
}

async function getClient(url: string, factory?: PrismaClientFactory): Promise<PrismaClientLike> {
  if (factory) return await factory(url);
  const key = sha256Hex(url).slice(0, 16);
  if (!globalForPrisma.tamvPrismaClientPromise || globalForPrisma.tamvPrismaKey !== key) {
    globalForPrisma.tamvPrismaKey = key;
    globalForPrisma.tamvPrismaClientPromise = defaultClientFactory(url).then((client) => ({ client }));
  }
  try {
    const entry = await globalForPrisma.tamvPrismaClientPromise;
    return entry.client;
  } catch (error) {
    globalForPrisma.tamvPrismaClientPromise = undefined;
    throw error;
  }
}

function safeMetadata(metadata: Record<string, unknown> | undefined): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  if (!metadata) return out;
  let count = 0;
  for (const [key, value] of Object.entries(metadata)) {
    if (count >= 16) break;
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/u.test(key)) continue;
    if (typeof value === "string") {
      const clean = sanitizeMemoryText(value, 200);
      out[key] = clean ?? null;
      count += 1;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
      count += 1;
    } else if (typeof value === "boolean" || value === null) {
      out[key] = value;
      count += 1;
    }
  }
  return out;
}

export interface PrismaRuntimeOptions {
  env?: PrismaEnv;
  clientFactory?: PrismaClientFactory;
  timeoutMs?: number;
  url?: string | null;
}

export async function recordMemoryEvent(
  input: PrismaMemoryEventInput,
  options: PrismaRuntimeOptions = {},
): Promise<PrismaMemoryEventResult> {
  const started = Date.now();
  const env = options.env ?? process.env;
  const url = options.url === undefined ? resolvePrismaDatabaseUrl(env) : options.url;
  if (!url) return { status: "not_configured", stored: false, latencyMs: 0 };
  const userId = input.userId.trim();
  const requestId = input.requestId.trim();
  if (!userId || !requestId) return { status: "unavailable", stored: false, latencyMs: 0 };

  const cleanUser = input.userMessage ? sanitizeMemoryText(input.userMessage, 8_000) : null;
  const cleanReply = input.assistantReply ? sanitizeMemoryText(input.assistantReply, 8_000) : null;
  const status = STATUS_SAFE.test(input.status) ? input.status : "unknown";
  const data = {
    id: randomUUID(),
    userId: userId.slice(0, 128),
    requestId: requestId.slice(0, 128),
    source: input.source,
    provider: input.provider,
    status,
    userDigest: cleanUser ? sha256Hex(cleanUser) : null,
    replyDigest: cleanReply ? sha256Hex(cleanReply) : null,
    memoriesUsed: Number.isSafeInteger(input.memoriesUsed) && input.memoriesUsed! >= 0 ? Math.min(input.memoriesUsed!, 50) : 0,
    latencyMs: Number.isFinite(input.latencyMs) && input.latencyMs! >= 0 ? Math.min(Math.trunc(input.latencyMs!), 120_000) : 0,
    metadata: safeMetadata({ ...(input.metadata ?? {}), model: input.model ?? null }),
  };
  const timeoutMs = options.timeoutMs ?? parsePrismaTimeoutMs(env);
  try {
    const client = await withTimeout(Promise.resolve(getClient(url, options.clientFactory)), timeoutMs);
    await withTimeout(client.isabellaMemoryEvent.create({ data }), timeoutMs);
    return { status: "ok", stored: true, latencyMs: Date.now() - started };
  } catch (error) {
    return {
      status: error instanceof PrismaTimeoutError ? "timeout" : "unavailable",
      stored: false,
      latencyMs: Date.now() - started,
    };
  }
}

export async function probePrismaReadiness(options: PrismaRuntimeOptions = {}): Promise<boolean> {
  const env = options.env ?? process.env;
  const url = options.url === undefined ? resolvePrismaDatabaseUrl(env) : options.url;
  if (!url) return false;
  try {
    const timeoutMs = options.timeoutMs ?? parsePrismaTimeoutMs(env);
    const client = await withTimeout(Promise.resolve(getClient(url, options.clientFactory)), timeoutMs);
    const delegate = client.isabellaMemoryEvent;
    if (typeof delegate.count !== "function") return false;
    await withTimeout(delegate.count({ where: { id: "__readiness_probe__" } }), timeoutMs);
    return true;
  } catch {
    return false;
  }
}
