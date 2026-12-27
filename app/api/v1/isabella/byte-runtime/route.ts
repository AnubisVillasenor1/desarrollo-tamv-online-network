import { randomUUID, timingSafeEqual } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import { enforcePublicRateLimit } from '@/lib/rate-limit/server';
import { mlJson, readMLJson } from '@/lib/isabella/ml-http';
import { PgHaalJournal } from '@/lib/isabella/haal/journal-db';
import { ByteLevelInferenceAdapter, ByteLevelRuntimeError, loadByteLevelModelManifest } from '@/services/isabella/src/inference/byte-level-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const Schema = z.object({ prompt: z.string().min(1).max(16_384), maxNewBytes: z.number().int().min(1).max(2_048).optional() }).strict();

function tokenMatches(request: Request, expected: string | undefined): boolean {
  if (!expected || expected.length < 32) return false;
  const match = /^Bearer ([^\s]+)$/.exec(request.headers.get('authorization') ?? '');
  if (!match) return false;
  const a = Buffer.from(match[1], 'utf8'), b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function GET() {
  return mlJson(200, {
    schema: 'tamv.isabella.byte-runtime.status.v1',
    enabled: process.env.ISABELLA_BYTE_RUNTIME_ENABLED?.trim().toLowerCase() === 'true',
    policyAcknowledged: process.env.ISABELLA_BYTE_RUNTIME_POLICY_ACK === 'I_APPROVE_LOCAL_BYTE_INFERENCE',
    configured: Boolean(process.env.ISABELLA_BYTE_RUNTIME_MANIFEST_FILE?.trim() && process.env.ISABELLA_BYTE_RUNTIME_URL?.trim()),
    modelFamily: 'BOLMO', auditStore: 'HAAL/PostgreSQL', auditRequiredBeforeInference: true,
    rawPromptPersistence: false, productionApproved: false,
    note: 'Experimental prototype. No cost, quality or production performance is claimed.',
  });
}
export async function POST(request: Request) {
  const limited = await enforcePublicRateLimit(request, { scope: 'isabella-byte-runtime-inference', limit: 20, windowMs: 60_000 });
  if (limited) return limited;
  if (!tokenMatches(request, process.env.ISABELLA_BYTE_RUNTIME_API_TOKEN)) return mlJson(401, { ok: false, code: 'UNAUTHORIZED' });
  if (process.env.ISABELLA_BYTE_RUNTIME_ENABLED?.trim().toLowerCase() !== 'true') return mlJson(503, { ok: false, code: 'BYTE_RUNTIME_DISABLED', productionApproved: false });
  if (process.env.ISABELLA_BYTE_RUNTIME_POLICY_ACK !== 'I_APPROVE_LOCAL_BYTE_INFERENCE') return mlJson(403, { ok: false, code: 'BYTE_RUNTIME_POLICY_ACK_REQUIRED' });
  if (!process.env.DATABASE_URL) return mlJson(503, { ok: false, code: 'HAAL_DATABASE_NOT_CONFIGURED' });
  const parsed = await readMLJson(request, 24_000);
  if (!parsed.ok) return mlJson(parsed.status, { ok: false, code: parsed.code });
  const body = Schema.safeParse(parsed.value);
  if (!body.success) return mlJson(400, { ok: false, code: 'REQUEST_INVALID' });
  const manifestPath = process.env.ISABELLA_BYTE_RUNTIME_MANIFEST_FILE?.trim();
  const baseUrl = process.env.ISABELLA_BYTE_RUNTIME_URL?.trim();
  if (!manifestPath || !baseUrl) return mlJson(503, { ok: false, code: 'BYTE_RUNTIME_NOT_CONFIGURED' });
  const traceId = randomUUID(), tenantId = process.env.ISABELLA_BYTE_RUNTIME_TENANT_ID?.trim() || 'internal:isabella';
  const journal = new PgHaalJournal();
  try {
    const manifestFile = resolve(manifestPath), info = await lstat(manifestFile);
    if (!info.isFile() || info.isSymbolicLink() || info.size > 1_000_000) return mlJson(503, { ok: false, code: 'BYTE_MANIFEST_FILE_INVALID' });
    const manifest = await loadByteLevelModelManifest(manifestFile);
    const adapter = new ByteLevelInferenceAdapter({
      baseUrl, apiKey: process.env.ISABELLA_BYTE_RUNTIME_SERVER_KEY?.trim() || undefined, manifest,
      maxInputBytes: Number(process.env.ISABELLA_BYTE_RUNTIME_MAX_INPUT_BYTES || 16_384),
      maxOutputBytes: Number(process.env.ISABELLA_BYTE_RUNTIME_MAX_OUTPUT_BYTES || 2_048),
      contextWindowBytes: 32_768, timeoutMs: Number(process.env.ISABELLA_BYTE_RUNTIME_TIMEOUT_MS || 30_000),
      allowRemote: Boolean(process.env.ISABELLA_BYTE_RUNTIME_ALLOWED_HOSTS?.trim()),
      allowedHosts: (process.env.ISABELLA_BYTE_RUNTIME_ALLOWED_HOSTS || '').split(',').map((v) => v.trim()).filter(Boolean),
      authorize: async (ctx) => {
        const id = await journal.append({
          schema: 'tamv.isabella.byte-inference.policy.v1', event: 'BYTE_INFERENCE_POLICY_DECISION', allowed: true,
          traceId: ctx.traceId, tenantId: ctx.tenantId, modelId: ctx.modelId, modelRevision: ctx.modelRevision,
          modelManifestSha256: ctx.modelManifestSha256, inputSha256: ctx.inputSha256, inputBytes: ctx.inputBytes,
          maxOutputBytes: ctx.maxOutputBytes, policyVersion: 'local-operator-ack-v1', at: new Date().toISOString(),
        });
        return { allowed: true, decisionId: id, policyVersion: 'local-operator-ack-v1' };
      },
      persistAudit: async (event) => journal.append({ ...event }),
    });
    const cap = Number(process.env.ISABELLA_BYTE_RUNTIME_MAX_OUTPUT_BYTES || 2_048);
    const result = await adapter.generate({
      prompt: body.data.prompt, maxTokens: Math.min(body.data.maxNewBytes ?? cap, cap), temperature: 0.2,
      metadata: { traceId, tenantId },
    });
    return mlJson(200, {
      ok: true, traceId, tenantId, text: result.text, modelId: result.modelId,
      modelRevision: result.modelRevision, modelManifestSha256: result.modelManifestSha256,
      generationUnit: 'byte', inputBytes: result.inputBytes, outputBytes: result.outputBytes,
      latencyMs: result.latencyMs, auditEvidenceId: result.auditEvidenceId, productionApproved: false,
    });
  } catch (error) {
    if (error instanceof ByteLevelRuntimeError) return mlJson(error.status, { ok: false, code: error.code, traceId });
    return mlJson(503, { ok: false, code: 'BYTE_RUNTIME_UNAVAILABLE', traceId });
  }
}
