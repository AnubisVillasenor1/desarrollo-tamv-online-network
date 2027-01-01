import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { z } from "zod";

import { runDatabaseMigrations, type MigrationRunResult } from "@/scripts/db-migrate.mjs";
import { resolveDatabaseUrl } from "@/lib/db/database-url";
import { readJsonBody, RequestBodyError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 300;

const responseHeaders = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

const requestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("plan") }).strict(),
  z.object({
    action: z.literal("apply"),
    planDigest: z.string().regex(/^[a-f0-9]{64}$/u),
  }).strict(),
]);

const RATE_LIMIT_WINDOW_MS = 5 * 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const RATE_LIMIT_MAX_BUCKETS = 1_000;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  return (first || realIp || "unknown").slice(0, 120);
}

function checkRateLimit(request: Request): { limited: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  if (rateLimitBuckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, bucket] of rateLimitBuckets) {
      if (bucket.resetAt <= now) rateLimitBuckets.delete(key);
    }
  }
  const key = clientKey(request);
  const existing = rateLimitBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimitBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { limited: false, retryAfterSeconds: 0 };
  }
  existing.count += 1;
  if (existing.count > RATE_LIMIT_MAX_REQUESTS) {
    return { limited: true, retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  return { limited: false, retryAfterSeconds: 0 };
}

function configuredToken(): string | null {
  if (process.env.TAMV_MIGRATION_ENABLED !== "1") return null;
  const token = process.env.TAMV_MIGRATION_TOKEN?.trim() ?? "";
  if (token.length < 24 || token.length > 512) return null;
  return token;
}

function presentedToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (authorization && /^Bearer\s+/iu.test(authorization)) {
    const value = authorization.replace(/^Bearer\s+/iu, "").trim();
    if (value) return value.slice(0, 512);
  }
  const header = request.headers.get("x-tamv-migration-token")?.trim();
  return header ? header.slice(0, 512) : null;
}

function tokenMatches(request: Request, expected: string): boolean {
  const presented = presentedToken(request);
  if (!presented) return false;
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const presentedDigest = createHash("sha256").update(presented, "utf8").digest();
  return timingSafeEqual(expectedDigest, presentedDigest);
}

function sanitizeLine(line: string): string {
  return line
    .replace(/postgres(?:ql)?:\/\/[^\s'"`]+/giu, "[REDACTED_DATABASE_URL]")
    .replace(/(password|passwd|pwd)\s*[:=]\s*[^\s'",;]+/giu, "$1=[REDACTED]")
    .replace(/(token|secret|api[_-]?key)\s*[:=]\s*[^\s'",;]+/giu, "$1=[REDACTED]")
    .slice(0, 600);
}

function sanitizeError(error: unknown): string {
  const raw = error instanceof Error ? error.message : "unknown_error";
  return sanitizeLine(raw).slice(0, 500) || "unknown_error";
}

function tailLogs(lines: string[]): string[] {
  const selected = lines.slice(-120).map(sanitizeLine);
  let total = 0;
  const output: string[] = [];
  for (let index = selected.length - 1; index >= 0; index -= 1) {
    const line = selected[index];
    if (total + line.length > 24_000 && output.length > 0) break;
    output.unshift(line);
    total += line.length + 1;
  }
  return output;
}

function summarizePreflight(lines: string[]): { pass: number; warn: number; fail: number } {
  let pass = 0;
  let warn = 0;
  let fail = 0;
  for (const line of lines) {
    if (line.startsWith("PASS ")) pass += 1;
    else if (line.startsWith("WARN ")) warn += 1;
    else if (line.startsWith("FAIL ")) fail += 1;
  }
  return { pass, warn, fail };
}

function jsonResponse(body: unknown, status: number, extraHeaders: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...responseHeaders, ...extraHeaders } });
}

export async function POST(request: Request) {
  const token = configuredToken();
  if (!token) {
    return jsonResponse({ error: "not_found" }, 404);
  }

  const rate = checkRateLimit(request);
  if (rate.limited) {
    return jsonResponse(
      { error: "rate_limited", retryAfterSeconds: rate.retryAfterSeconds },
      429,
      { "Retry-After": String(rate.retryAfterSeconds) },
    );
  }

  if (!tokenMatches(request, token)) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413
        : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return jsonResponse({ error: "invalid_request_body" }, status);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "invalid_request", issues: parsed.error.issues.map((issue) => issue.path.join(".") || "body") }, 422);
  }

  const databaseUrl = resolveDatabaseUrl();
  if (!databaseUrl) {
    return jsonResponse({ error: "database_not_configured" }, 503);
  }

  const action = parsed.data.action;
  const auditId = randomUUID();
  const startedAt = Date.now();
  const logs: string[] = [];
  const logger = {
    log: (line: string) => { logs.push(line); },
    error: (line: string) => { logs.push(line); },
    warn: (line: string) => { logs.push(line); },
  };

  try {
    const result: MigrationRunResult = await runDatabaseMigrations({
      databaseUrl,
      apply: action === "apply",
      ...(action === "apply" ? { expectedDigest: parsed.data.planDigest } : {}),
      migrationsDirectory: path.join(process.cwd(), "migrations"),
      preflightScriptPath: path.join(process.cwd(), "scripts", "db-preflight.mjs"),
      logger,
    });
    const durationMs = Date.now() - startedAt;
    console.info(JSON.stringify({
      event: "db_migrations_result",
      auditId,
      action,
      ok: true,
      planDigest: result.planDigest,
      total: result.total,
      appliedCount: result.appliedCount,
      pendingCount: result.pendingCount,
      appliedNow: result.applied.length,
      baselineMode: result.baselineMode,
      durationMs,
    }));
    return jsonResponse({
      ok: true,
      auditId,
      action,
      durationMs,
      result: {
        mode: result.mode,
        target: result.target,
        trackingTableExists: result.trackingTableExists,
        total: result.total,
        appliedCount: result.appliedCount,
        pendingCount: result.pendingCount,
        planDigest: result.planDigest,
        baselineMode: result.baselineMode,
        applied: result.applied,
        verification: result.verification,
        migrations: result.migrations,
      },
      preflight: summarizePreflight(logs),
      logs: tailLogs(logs),
    }, 200);
  } catch (error) {
    const durationMs = Date.now() - startedAt;
    const message = sanitizeError(error);
    console.error(JSON.stringify({
      event: "db_migrations_result",
      auditId,
      action,
      ok: false,
      message,
      durationMs,
    }));
    return jsonResponse({
      ok: false,
      auditId,
      action,
      error: "migration_failed",
      message,
      durationMs,
      preflight: summarizePreflight(logs),
      logs: tailLogs(logs),
    }, 409);
  }
}
