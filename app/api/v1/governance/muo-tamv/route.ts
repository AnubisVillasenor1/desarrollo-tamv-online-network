import { createHash, randomUUID } from "node:crypto";
import { auth } from "@/lib/auth";
import { getAppRole } from "@/lib/auth-helpers";
import { pool } from "@/lib/db";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { canonicalizeMerkleRecord } from "@/lib/lgs/merkle.ts";
import {
  evaluateMuoTamv,
  FEDERATIONS,
  LEVELS,
  SUBLEVELS,
  type MuoContext,
} from "@/lib/governance/muo-tamv";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  federation: z.enum(FEDERATIONS),
  level: z.enum(LEVELS),
  sublevel: z.enum(SUBLEVELS),
  mode: z.enum(["online", "island"]),
  intent: z.enum([
    "technical_analysis",
    "speculative_generation",
    "scientific_documentation",
    "commercial_flow",
    "creative_work",
    "territorial_service",
    "training",
  ]),
  license: z.enum(["CC-BY-4.0", "Apache-2.0", "AGPL-3.0", "TAMV-PRIVATE", "HYBRID"]),
  requestedAction: z.enum(["read", "draft", "mutate", "publish", "financial_settlement", "learn", "deploy"]),
  evidenceRefs: z.array(z.string().trim().min(1).max(200)).min(1).max(100)
    .refine((refs) => new Set(refs).size === refs.length, "evidenceRefs must be unique"),
}).strict();

const LICENSES = new Set(["CC-BY-4.0", "Apache-2.0", "AGPL-3.0", "TAMV-PRIVATE", "HYBRID"]);
const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const sha3_512 = (value: string) => createHash("sha3-512").update(value, "utf8").digest("hex");
const csvSet = (value: string | undefined) =>
  new Set((value ?? "").split(",").map((item) => item.trim()).filter(Boolean));

function noStore(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0", "X-Content-Type-Options": "nosniff" },
  });
}

function roleMayPerform(role: string, action: MuoContext["requestedAction"]): boolean {
  if (action === "read" || action === "draft") return ["admin", "editor", "reviewer", "member"].includes(role);
  return role === "admin";
}

async function resolveAuthenticatedUser(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return null;
  const role = await getAppRole(session.user.id);
  return { user: session.user, role };
}

async function resolveOperator(request: Request) {
  const actor = await resolveAuthenticatedUser(request);
  if (!actor || !["admin", "editor", "reviewer"].includes(actor.role)) return null;
  return actor;
}

export async function GET(request: Request): Promise<Response> {
  const operator = await resolveOperator(request).catch(() => null);
  if (!operator) return noStore({ success: false, error: "GOVERNANCE_OPERATOR_REQUIRED" }, 401);
  const adminScopes = [...csvSet(process.env.MUO_ADMIN_SCOPES)];
  const memberScopes = [...csvSet(process.env.MUO_MEMBER_SCOPES)];
  const acceptedLicenses = [...csvSet(process.env.MUO_ACCEPTED_LICENSES)].filter((license) => LICENSES.has(license));
  const configured = Boolean(process.env.MUO_POLICY_VERSION?.trim()) &&
    adminScopes.length > 0 && memberScopes.length > 0 && acceptedLicenses.length > 0 &&
    Boolean(process.env.BOOKPI_INTEGRITY_SECRET && process.env.BOOKPI_INTEGRITY_SECRET.length >= 32);
  return noStore({
    success: true,
    protocol: "M.U.O.-TAMV",
    version: "1.1.0",
    configured,
    policyVersion: process.env.MUO_POLICY_VERSION?.trim() || null,
    configuredActions: adminScopes,
    memberActions: memberScopes,
    acceptedLicenses,
    timeUpClear: process.env.TIME_UP_STATUS?.trim().toUpperCase() === "CLEAR",
    emergencyHalt: ["1", "true", "yes", "halted"].includes((process.env.TAMV_EMERGENCY_HALT ?? "").trim().toLowerCase()),
    auditBackend: "PostgreSQL bookpi_events + muo_tamv_decisions",
    execution: "adjudication-and-audit-only; no downstream action is executed by this endpoint",
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return noStore({ success: false, error: "ORIGIN_NOT_ALLOWED" }, 403);
  const limited = await enforcePublicRateLimit(request, {
    scope: "governance-muo-tamv",
    limit: 30,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let operator: Awaited<ReturnType<typeof resolveAuthenticatedUser>>;
  try {
    operator = await resolveAuthenticatedUser(request);
  } catch {
    return noStore({ success: false, error: "SESSION_VERIFICATION_UNAVAILABLE" }, 503);
  }
  if (!operator) return noStore({ success: false, error: "GOVERNANCE_OPERATOR_REQUIRED" }, 401);

  const idempotencyKey = request.headers.get("Idempotency-Key")?.trim() ?? "";
  if (!/^[A-Za-z0-9._:-]{8,128}$/u.test(idempotencyKey)) {
    return noStore({ success: false, error: "IDEMPOTENCY_KEY_REQUIRED" }, 400);
  }

  let body: unknown;
  try {
    body = await readJsonBody(request, 32_768);
  } catch (error) {
    return noStore({
      success: false,
      error: error instanceof RequestBodyError ? error.message : "REQUEST_BODY_INVALID",
    }, 400);
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return noStore({ success: false, error: "MUO_INVALID_REQUEST" }, 422);

  const policyVersion = process.env.MUO_POLICY_VERSION?.trim() ?? "";
  const integritySecret = process.env.BOOKPI_INTEGRITY_SECRET ?? "";
  if (!policyVersion || integritySecret.length < 32) {
    return noStore({ success: false, error: "MUO_AUDIT_CONFIGURATION_REQUIRED" }, 503);
  }

  const requestData = parsed.data;
  const actorUserId = operator.user.id;
  const actorId = `human:${actorUserId}`;
  const requestFingerprint = sha256(canonicalizeMerkleRecord(requestData));
  const eventId = `muo-${randomUUID()}`;
  const timestamp = new Date().toISOString();
  const scopes = csvSet(operator.role === "admin" ? process.env.MUO_ADMIN_SCOPES : process.env.MUO_MEMBER_SCOPES);
  const acceptedLicenses = new Set([...csvSet(process.env.MUO_ACCEPTED_LICENSES)].filter((license) => LICENSES.has(license)));
  const emergencyHalt = ["1", "true", "yes", "halted"].includes(
    (process.env.TAMV_EMERGENCY_HALT ?? "").trim().toLowerCase(),
  );
  const safety = {
    passed: !emergencyHalt,
    timeUpClear: !emergencyHalt && process.env.TIME_UP_STATUS?.trim().toUpperCase() === "CLEAR",
  };

  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    await client.query("SELECT set_config('app.actor_id', $1, true)", [actorId]);
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["bookpi:bookpi_events"]);

    const chainCheck = await client.query(
      "SELECT valid, checked_events FROM public.bookpi_validate_actor_chain($1, $2)",
      [actorId, integritySecret],
    );
    if (chainCheck.rows[0]?.valid !== true) throw new Error("BOOKPI_CHAIN_INVALID");

    const existing = await client.query(
      "SELECT event_id, decision, event_hash, request_digest FROM public.muo_tamv_decisions WHERE actor_user_id = $1 AND idempotency_key = $2 LIMIT 1",
      [actorUserId, idempotencyKey],
    );
    if (existing.rows[0]) {
      const row = existing.rows[0] as { event_id: string; decision: MuoContext | Record<string, unknown>; event_hash: string; request_digest: string };
      if (row.request_digest !== requestFingerprint) {
        await client.query("ROLLBACK");
        transactionOpen = false;
        return noStore({ success: false, error: "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST" }, 409);
      }
      await client.query("COMMIT");
      transactionOpen = false;
      const decision = row.decision as { allowed?: boolean; disposition?: string };
      return noStore({
        success: decision.allowed === true,
        decision,
        audit: { eventId: row.event_id, hash: row.event_hash, idempotentReplay: true },
        execution: "NOT_EXECUTED",
      }, decision.allowed === true ? 200 : 403);
    }

    const evidenceResult = await client.query(
      "SELECT id, hash FROM public.bookpi_events WHERE actor_id = $1 AND id = ANY($2::text[]) ORDER BY id ASC",
      [actorId, [...new Set(requestData.evidenceRefs)]],
    );
    const evidenceRows = evidenceResult.rows as Array<{ id: string; hash: string }>;
    const evidenceById = new Map(evidenceRows.map((row) => [row.id, row]));

    const consentRefs = requestData.evidenceRefs
      .filter((ref) => ref.startsWith("account-policy-consent:"))
      .map((ref) => ref.slice("account-policy-consent:".length));
    const consentEvidenceResult = consentRefs.length > 0
      ? await client.query(
          `SELECT id, user_id, policy_key, policy_version, policy_path, source, accepted_at
             FROM public.account_policy_consents
            WHERE user_id = $1 AND id = ANY($2::text[]) AND policy_version = $3`,
          [actorUserId, consentRefs, policyVersion],
        )
      : { rows: [] as unknown[] };
    const consentEvidenceRows = consentEvidenceResult.rows as Array<{
      id: string;
      user_id: string;
      policy_key: string;
      policy_version: string;
      policy_path: string;
      source: string;
      accepted_at: Date | string;
    }>;
    const consentEvidenceByRef = new Map<string, { id: string; hash: string; policyKey: string }>();
    for (const row of consentEvidenceRows) {
      const ref = `account-policy-consent:${row.id}`;
      const acceptedAt = new Date(row.accepted_at).toISOString();
      const hash = sha256(canonicalizeMerkleRecord({
        id: row.id,
        userId: row.user_id,
        policyKey: row.policy_key,
        policyVersion: row.policy_version,
        policyPath: row.policy_path,
        source: row.source,
        acceptedAt,
      }));
      consentEvidenceByRef.set(ref, { id: ref, hash, policyKey: row.policy_key });
    }

    const resolvedEvidence = requestData.evidenceRefs.flatMap((ref) => {
      const bookPiRecord = evidenceById.get(ref);
      if (bookPiRecord) return [bookPiRecord];
      const consentRecord = consentEvidenceByRef.get(ref);
      if (consentRecord && consentRecord.policyKey === `tamv-governance:${requestData.license}`) {
        return [{ id: consentRecord.id, hash: consentRecord.hash }];
      }
      return [];
    });
    const policyAccepted = acceptedLicenses.has(requestData.license) &&
      requestData.evidenceRefs.some((ref) => consentEvidenceByRef.get(ref)?.policyKey === `tamv-governance:${requestData.license}`);
    const roleAllowed = roleMayPerform(operator.role, requestData.requestedAction);
    const context: MuoContext = {
      federation: requestData.federation,
      level: requestData.level,
      sublevel: requestData.sublevel,
      mode: requestData.mode,
      intent: requestData.intent,
      identity: { authenticated: true, subjectId: `user:${actorUserId}` },
      authority: { granted: scopes.has(requestData.requestedAction) && roleAllowed, scope: [...scopes] },
      policy: {
        accepted: policyAccepted,
        license: requestData.license,
        policyVersion,
      },
      evidence: {
        present: requestData.evidenceRefs.length === resolvedEvidence.length && resolvedEvidence.length > 0,
        refs: resolvedEvidence.map((row) => row.id),
        hashes: resolvedEvidence.map((row) => row.hash),
      },
      safety,
      requestedAction: requestData.requestedAction,
    };
    const decision = evaluateMuoTamv(context);
    const digest = sha256(canonicalizeMerkleRecord({
      protocol: "M.U.O.-TAMV",
      eventId,
      timestamp,
      actorId,
      context,
      decision,
      evidenceRefs: requestData.evidenceRefs,
      idempotencyKey,
    }));

    const previous = await client.query(
      "SELECT sequence, hash FROM public.bookpi_events WHERE actor_id = $1 ORDER BY sequence DESC LIMIT 1",
      [actorId],
    );
    const last = previous.rows[0] as { sequence: number | string; hash: string } | undefined;
    const sequence = last ? Number(last.sequence) + 1 : 1;
    if (!Number.isSafeInteger(sequence) || sequence < 1) throw new Error("BOOKPI_SEQUENCE_INVALID");
    const previousHash = last?.hash ?? "0".repeat(64);
    const header = {
      type: "MUO_TAMV_DECISION",
      source: "tamv-online-network",
      protocol: "tamv-federation-v1",
      hehepcontext: { hexagon: requestData.federation, domain: "governance" },
    };
    const payload = {
      eventId,
      timestamp,
      actorId,
      actorUserId,
      action: requestData.requestedAction,
      request: requestData,
      decision,
      decisionDigest: digest,
      requestDigest: requestFingerprint,
    };
    const schemaVersion = "1.0.0";
    const meta = { source: "muo-tamv-api", idempotencyKey, policyVersion, requestDigest: requestFingerprint };
    const core = { id: eventId, type: "MUO_TAMV_DECISION", sequence, prevHash: previousHash, timestamp, actorId, header, payload, schemaVersion, meta };
    const canonical = canonicalizeMerkleRecord(core);
    const eventHash = sha256(canonical);
    const integrity = sha3_512(`${integritySecret}:${eventHash}`);

    await client.query(
      `INSERT INTO public.bookpi_events
        (id, type, sequence, prev_hash, timestamp, actor_id, payload, schema_version, meta, header, hash, integrity, canonical)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9::jsonb,$10::jsonb,$11,$12,$13)`,
      [eventId, "MUO_TAMV_DECISION", sequence, previousHash, timestamp, actorId, JSON.stringify(payload), schemaVersion, JSON.stringify(meta), JSON.stringify(header), eventHash, integrity, canonical],
    );
    await client.query(
      `INSERT INTO public.muo_tamv_decisions
        (sequence, event_id, idempotency_key, actor_user_id, actor_ref, action, mode, context, decision, evidence_refs, policy_version, request_digest, previous_hash, event_hash, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::text[],$11,$12,$13,$14,$15)`,
      [sequence, eventId, idempotencyKey, actorUserId, actorId, requestData.requestedAction, requestData.mode, JSON.stringify(context), JSON.stringify(decision), requestData.evidenceRefs, policyVersion, requestFingerprint, previousHash, eventHash, timestamp],
    );
    await client.query("COMMIT");
    transactionOpen = false;
    return noStore({
      success: decision.allowed,
      decision,
      audit: { eventId, sequence, previousHash, hash: eventHash, digest },
      execution: "NOT_EXECUTED",
      invariants: ["CAPABILITY != AUTHORITY", "EXECUTION != EVIDENCE", "LEARNING != PRODUCTION"],
    }, decision.allowed ? 200 : 403);
  } catch (error) {
    if (transactionOpen) {
      try { await client.query("ROLLBACK"); } catch { /* preserve original error */ }
    }
    console.error("[MUO-TAMV] transaction failed", error instanceof Error ? error.name : "UnknownError");
    return noStore({ success: false, error: "MUO_AUDIT_TRANSACTION_FAILED", decision: "REJECT" }, 503);
  } finally {
    client.release();
  }
}
