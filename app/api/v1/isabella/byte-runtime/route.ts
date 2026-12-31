import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { resolve } from 'node:path';
import { z } from 'zod';
import { enforcePublicRateLimit } from '@/lib/rate-limit/server';
import { CROWN_VERSION, evaluateCrown } from '@/lib/governance/crown';
import { mlJson, readMLJson } from '@/lib/isabella/ml-http';
import { PgHaalJournal } from '@/lib/isabella/haal/journal-db';
import { ByteLevelInferenceAdapter, ByteLevelRuntimeError, loadByteLevelModelManifest } from '@/services/isabella/src/inference/byte-level-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const Schema = z.object({ prompt: z.string().min(1).max(16_384), maxNewBytes: z.number().int().min(1).max(2_048).optional() }).strict();

function tokenIsConfigured(token: string | undefined): token is string {
  return Boolean(token && token.length >= 32
    && !/^(?:replace[-_ ]with|your[-_ ]|change[-_ ]me|changeme|example|placeholder|<[^>]+>)/i.test(token));
}
function tokenMatches(request: Request, expected: string | undefined): boolean {
  if (!tokenIsConfigured(expected)) return false;
  const match = /^Bearer ([^\s]+)$/.exec(request.headers.get('authorization') ?? '');
  if (!match) return false;
  const a = Buffer.from(match[1], 'utf8'), b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
function isLoopbackBaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol)
      && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
      && !url.username && !url.password;
  } catch { return false; }
}
export async function GET() {
  return mlJson(200, {
    schema: 'tamv.isabella.byte-runtime.status.v1',
    enabled: process.env.ISABELLA_BYTE_RUNTIME_ENABLED?.trim().toLowerCase() === 'true',
    policyAcknowledged: process.env.ISABELLA_BYTE_RUNTIME_POLICY_ACK === 'I_APPROVE_LOCAL_BYTE_INFERENCE',
    policyProvider: CROWN_VERSION,
    tenantConfigured: /^[a-z0-9][a-z0-9._:-]{0,127}$/i.test(process.env.ISABELLA_BYTE_RUNTIME_TENANT_ID?.trim() ?? ''),
    manifestPinConfigured: /^[a-f0-9]{64}$/i.test(process.env.ISABELLA_BYTE_RUNTIME_EXPECTED_MANIFEST_SHA256?.trim() ?? ''),
    configured: Boolean(process.env.ISABELLA_BYTE_RUNTIME_MANIFEST_FILE?.trim() && process.env.ISABELLA_BYTE_RUNTIME_URL?.trim()),
    remoteInferenceAllowed: false,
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
  const traceId = randomUUID();
  const tenantId = process.env.ISABELLA_BYTE_RUNTIME_TENANT_ID?.trim() ?? '';
  const expectedManifestSha = process.env.ISABELLA_BYTE_RUNTIME_EXPECTED_MANIFEST_SHA256?.trim().toLowerCase() ?? '';
  if (!/^[a-z0-9][a-z0-9._:-]{0,127}$/i.test(tenantId)) return mlJson(503, { ok: false, code: 'BYTE_TENANT_ID_REQUIRED' });
  if (!/^[a-f0-9]{64}$/.test(expectedManifestSha)) return mlJson(503, { ok: false, code: 'BYTE_MANIFEST_PIN_REQUIRED' });
  if (!isLoopbackBaseUrl(baseUrl)) return mlJson(503, { ok: false, code: 'BYTE_RUNTIME_MUST_BE_LOOPBACK' });
  if (process.env.ISABELLA_BYTE_RUNTIME_ALLOWED_HOSTS?.trim()) return mlJson(503, { ok: false, code: 'BYTE_REMOTE_INFERENCE_DISABLED' });
  const maxInputBytes = Number(process.env.ISABELLA_BYTE_RUNTIME_MAX_INPUT_BYTES || 16_384);
  const maxOutputBytes = Number(process.env.ISABELLA_BYTE_RUNTIME_MAX_OUTPUT_BYTES || 2_048);
  const timeoutMs = Number(process.env.ISABELLA_BYTE_RUNTIME_TIMEOUT_MS || 30_000);
  if (!Number.isInteger(maxInputBytes) || maxInputBytes < 1 || maxInputBytes > 16_384
    || !Number.isInteger(maxOutputBytes) || maxOutputBytes < 1 || maxOutputBytes > 2_048
    || !Number.isInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 60_000) {
    return mlJson(503, { ok: false, code: 'BYTE_RUNTIME_LIMITS_INVALID' });
  }
  const token = process.env.ISABELLA_BYTE_RUNTIME_API_TOKEN ?? '';
  // Fingerprint for audit correlation only (not password hashing).
  const tokenFingerprint = createHmac('sha256', 'tamv:isabella-byte-runtime-token-fingerprint').update(token).digest('hex');
  const journal = new PgHaalJournal();
  try {
    const manifest = await loadByteLevelModelManifest(resolve(manifestPath));
    if (manifest.manifestSha256 !== expectedManifestSha) return mlJson(409, { ok: false, code: 'BYTE_MANIFEST_PIN_MISMATCH', traceId });
    const adapter = new ByteLevelInferenceAdapter({
      baseUrl, apiKey: process.env.ISABELLA_BYTE_RUNTIME_SERVER_KEY?.trim() || undefined, manifest,
      maxInputBytes, maxOutputBytes, contextWindowBytes: 32_768, timeoutMs,
      allowRemote: false, allowedHosts: [],
      authorize: async (ctx) => {
        const evaluatedAt = new Date();
        const expiresAt = new Date(evaluatedAt.getTime() + 30_000);
        const evidenceId = await journal.append({
          schema: 'tamv.isabella.byte-inference.policy-evidence.v1',
          event: 'BYTE_INFERENCE_POLICY_EVIDENCE',
          traceId: ctx.traceId, tenantId, tokenFingerprint, action: ctx.action,
          modelId: ctx.modelId, modelRevision: ctx.modelRevision,
          modelManifestSha256: ctx.modelManifestSha256, inputSha256: ctx.inputSha256,
          inputBytes: ctx.inputBytes, maxOutputBytes: ctx.maxOutputBytes,
          policyAcknowledged: true, localOnly: true,
        });
        const verdict = evaluateCrown({
          operation_id: ctx.traceId,
          operation_type: ctx.action,
          decision_class: 'D1',
          evaluated_at: evaluatedAt.toISOString(),
          expires_at: expiresAt.toISOString(),
          requires_human_approval: false,
          factors: {
            identity: { present: Boolean(tenantId) && /^[a-f0-9]{64}$/.test(tokenFingerprint), evidence_ref: `haal:${evidenceId}:identity` },
            authority: { present: tokenIsConfigured(token) && process.env.ISABELLA_BYTE_RUNTIME_POLICY_ACK === 'I_APPROVE_LOCAL_BYTE_INFERENCE', evidence_ref: `haal:${evidenceId}:authority` },
            policy: { present: ctx.modelId === manifest.modelId && ctx.modelManifestSha256 === expectedManifestSha, evidence_ref: `haal:${evidenceId}:policy` },
            evidence: { present: /^[a-f0-9]{64}$/.test(ctx.inputSha256) && /^[a-f0-9]{64}$/.test(ctx.modelManifestSha256), evidence_ref: `haal:${evidenceId}:evidence` },
            safety: { present: ctx.inputBytes <= maxInputBytes && ctx.maxOutputBytes <= maxOutputBytes && isLoopbackBaseUrl(baseUrl), evidence_ref: `haal:${evidenceId}:safety` },
            validity: { present: true, evidence_ref: `haal:${evidenceId}:validity` },
          },
        });
        const decisionId = await journal.append({
          schema: 'tamv.isabella.byte-inference.crown-decision.v1',
          event: 'CROWN_POLICY_DECISION',
          evidenceId, tokenFingerprint, modelManifestSha256: ctx.modelManifestSha256,
          inputSha256: ctx.inputSha256, ...verdict,
        });
        return { allowed: verdict.allow_product === 1, decisionId, policyVersion: CROWN_VERSION, reasonCode: verdict.verdict };
      },
      persistAudit: async (event) => journal.append({ ...event }),
    });
    const result = await adapter.generate({
      prompt: body.data.prompt, maxTokens: Math.min(body.data.maxNewBytes ?? maxOutputBytes, maxOutputBytes), temperature: 0.2,
      metadata: { traceId, tenantId },
    });
    return mlJson(200, {
      ok: true, traceId, tenantId, text: result.text, modelId: result.modelId,
      modelRevision: result.modelRevision, modelManifestSha256: result.modelManifestSha256,
      generationUnit: 'byte', inputBytes: result.inputBytes, outputBytes: result.outputBytes,
      latencyMs: result.latencyMs, auditEvidenceId: result.auditEvidenceId,
      policyProvider: CROWN_VERSION, productionApproved: false,
    });
  } catch (error) {
    if (error instanceof ByteLevelRuntimeError) return mlJson(error.status, { ok: false, code: error.code, traceId });
    return mlJson(503, { ok: false, code: 'BYTE_RUNTIME_UNAVAILABLE', traceId });
  }
}
