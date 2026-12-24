import { createHash, randomUUID } from "node:crypto";
import registryJson from "../../config/federations/registry.v2.json" with { type: "json" };
import { pool } from "@/lib/db";
import { canonicalJson, sha256Hex } from "@/lib/msr/v2/canonical";
import { verifyFederationNodeRequest } from "@/services/federation-node/src/protocol.mjs";
import {
  isFederationTaskAllowed,
  parseFederationRegistry,
} from "./canonical-registry.ts";

export const FEDERATION_PROFILE_ID = "tamv-hepta-operational-v2" as const;
export const FEDERATION_PROFILE_VERSION = "2.0.0" as const;
export const FEDERATION_CODES = ["F1", "F2", "F3", "F4", "F5", "F6", "F7"] as const;
export type FederationCode = (typeof FEDERATION_CODES)[number];
export const FEDERATION_TASKS = [
  "runtime.health",
  "federation.echo",
  "knowledge.lookup",
  "isabella.inference",
] as const;
export type FederationTask = (typeof FEDERATION_TASKS)[number];

export const CANONICAL_FEDERATION_REGISTRY = parseFederationRegistry(registryJson);

// La taxonomía operativa v2 se deriva del registro versionado; no se duplica aquí.
export const FEDERATION_DOMAINS = CANONICAL_FEDERATION_REGISTRY.federations.map((federation) => ({
  code: federation.code,
  name: federation.name,
  responsibility: federation.responsibility,
}));

const MAX_SIGNED_BODY_BYTES = 64 * 1024;
const MAX_CLOCK_SKEW_MS = 2 * 60 * 1000;
const NONCE_TTL_MS = 10 * 60 * 1000;

export class FederationRuntimeError extends Error {
  constructor(readonly code: string, message: string, readonly status = 409) {
    super(message);
    this.name = "FederationRuntimeError";
  }
}

export interface FederationNodeIdentity {
  nodeId: string;
  federationCode: FederationCode;
  keyThumbprint: string;
  allowedTasks: FederationTask[];
}

export interface SignedNodeRequest {
  node: FederationNodeIdentity;
  body: Record<string, unknown>;
}

export interface ClaimedFederationJob {
  jobId: string;
  profileId: string;
  federationCode: FederationCode;
  taskType: FederationTask;
  payload: Record<string, unknown>;
  payloadSha256: string;
  leaseToken: string;
  leaseExpiresAt: string;
  attempt: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isFederationCode(value: unknown): value is FederationCode {
  return typeof value === "string" && (FEDERATION_CODES as readonly string[]).includes(value);
}

function isTask(value: unknown): value is FederationTask {
  return typeof value === "string" && (FEDERATION_TASKS as readonly string[]).includes(value);
}


async function appendFederationEvent(
  client: import("pg").PoolClient,
  federationCode: FederationCode,
  eventType: string,
  actorType: "system" | "user" | "node",
  actorId: string,
  payload: Record<string, unknown>,
) {
  const eventId = randomUUID();
  const payloadCanonical = canonicalJson(payload);
  const payloadHash = sha256Hex(payloadCanonical);
  await client.query(
    `INSERT INTO public.tamv_federation_event_heads (profile_id, federation_code)
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [FEDERATION_PROFILE_ID, federationCode],
  );
  const headResult = await client.query(
    `SELECT last_sequence, last_digest
       FROM public.tamv_federation_event_heads
      WHERE profile_id = $1 AND federation_code = $2
      FOR UPDATE`,
    [FEDERATION_PROFILE_ID, federationCode],
  );
  const head = headResult.rows[0] as { last_sequence: number | string; last_digest: string } | undefined;
  if (!head) throw new FederationRuntimeError("FEDERATION_EVENT_HEAD_MISSING", "Falta la cabeza de evidencia federativa.", 503);
  const sequence = Number(head.last_sequence) + 1;
  const previousDigest = head.last_digest;
  const digest = sha256Hex([
    "TAMV:FEDERATION-EVENT:V1",
    FEDERATION_PROFILE_ID,
    federationCode,
    String(sequence),
    previousDigest,
    eventId,
    eventType,
    actorType,
    actorId,
    payloadHash,
  ].join("\n"));
  await client.query(
    `INSERT INTO public.tamv_federation_events
      (profile_id, federation_code, sequence, event_id, event_type, actor_type,
       actor_id, payload, payload_sha256, previous_digest, event_digest)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11)`,
    [FEDERATION_PROFILE_ID, federationCode, sequence, eventId, eventType, actorType, actorId,
      payloadCanonical, payloadHash, previousDigest, digest],
  );
  await client.query(
    `UPDATE public.tamv_federation_event_heads
        SET last_sequence = $3, last_digest = $4, updated_at = clock_timestamp()
      WHERE profile_id = $1 AND federation_code = $2`,
    [FEDERATION_PROFILE_ID, federationCode, sequence, digest],
  );
  return { eventId, sequence, digest };
}

async function setDomainScope(client: import("pg").PoolClient, code: FederationCode | "*") {
  await client.query("SELECT set_config('app.tamv_federation_code', $1, true)", [code]);
}

/**
 * Persists a privacy-minimized receipt for a successful domain operation.
 * Raw request and result bodies are deliberately excluded from the append-only ledger.
 */
export async function recordFederationDomainOperation(input: {
  federationCode: FederationCode;
  actorUserId: string;
  operation: string;
  request: Record<string, unknown>;
  result: Record<string, unknown>;
  outcome?: "completed" | "rejected";
  errorCode?: string;
}) {
  if (!isFederationCode(input.federationCode) ||
      !input.actorUserId.trim() ||
      !/^[a-z][a-z0-9.-]{2,79}$/u.test(input.operation)) {
    throw new FederationRuntimeError("DOMAIN_OPERATION_AUDIT_INPUT_INVALID", "La evidencia de operación contiene campos inválidos.", 422);
  }
  const requestSha256 = sha256Hex(canonicalJson(input.request));
  const resultSha256 = sha256Hex(canonicalJson(input.result));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setDomainScope(client, "*");
    const domain = await client.query(
      "SELECT status FROM public.tamv_federation_domains WHERE profile_id = $1 AND federation_code = $2 FOR KEY SHARE",
      [FEDERATION_PROFILE_ID, input.federationCode],
    );
    if (domain.rows[0]?.status !== "active") {
      throw new FederationRuntimeError("FEDERATION_DOMAIN_DISABLED", "La federación no está activa.", 409);
    }
    const receipt = await appendFederationEvent(
      client,
      input.federationCode,
      input.outcome === "rejected" ? "domain.operation.rejected" : "domain.operation.completed",
      "user",
      input.actorUserId,
      {
        contract: "TAMV.FEDERATION.DOMAIN_OPERATION.V1",
        operation: input.operation,
        requestSha256,
        resultSha256,
        outcome: input.outcome ?? "completed",
        errorCode: input.errorCode ?? null,
        rawPayloadStored: false,
      },
    );
    await client.query("COMMIT");
    return { ...receipt, requestSha256, resultSha256 };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("DOMAIN_OPERATION_AUDIT_UNAVAILABLE", "No se pudo persistir el recibo de auditoría federativa.", 503);
  } finally {
    client.release();
  }
}

export async function verifyFederationEventLedger(federationCode: FederationCode) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await setDomainScope(client, "*");
    const headResult = await client.query(
      "SELECT last_sequence, last_digest FROM public.tamv_federation_event_heads WHERE profile_id = $1 AND federation_code = $2",
      [FEDERATION_PROFILE_ID, federationCode],
    );
    const head = headResult.rows[0] as { last_sequence: number | string; last_digest: string } | undefined;
    if (!head) throw new FederationRuntimeError("FEDERATION_EVENT_HEAD_MISSING", "No existe cabeza de evidencia para la federación.", 404);
    const result = await client.query(
      "SELECT sequence, event_id::text AS event_id, event_type, actor_type, actor_id, payload, payload_sha256, previous_digest, event_digest FROM public.tamv_federation_events WHERE profile_id = $1 AND federation_code = $2 ORDER BY sequence ASC",
      [FEDERATION_PROFILE_ID, federationCode],
    );
    const events = result.rows as Array<{
      sequence: number | string;
      event_id: string;
      event_type: string;
      actor_type: "system" | "user" | "node";
      actor_id: string;
      payload: Record<string, unknown>;
      payload_sha256: string;
      previous_digest: string;
      event_digest: string;
    }>;
    let previousDigest = "0".repeat(64);
    let failure: { sequence: number; reason: string } | null = null;
    for (let index = 0; index < events.length; index += 1) {
      const event = events[index];
      const sequence = Number(event.sequence);
      if (sequence !== index + 1) {
        failure = { sequence, reason: "SEQUENCE_GAP" };
        break;
      }
      if (event.previous_digest !== previousDigest) {
        failure = { sequence, reason: "PREVIOUS_DIGEST_MISMATCH" };
        break;
      }
      const payloadDigest = sha256Hex(canonicalJson(event.payload));
      if (payloadDigest !== event.payload_sha256) {
        failure = { sequence, reason: "PAYLOAD_DIGEST_MISMATCH" };
        break;
      }
      const expectedDigest = sha256Hex([
        "TAMV:FEDERATION-EVENT:V1",
        FEDERATION_PROFILE_ID,
        federationCode,
        String(sequence),
        previousDigest,
        event.event_id,
        event.event_type,
        event.actor_type,
        event.actor_id,
        payloadDigest,
      ].join("\n"));
      if (expectedDigest !== event.event_digest) {
        failure = { sequence, reason: "EVENT_DIGEST_MISMATCH" };
        break;
      }
      previousDigest = event.event_digest;
    }
    const headSequence = Number(head.last_sequence);
    if (!failure && (headSequence !== events.length || head.last_digest !== previousDigest)) {
      failure = { sequence: events.length, reason: "LEDGER_HEAD_MISMATCH" };
    }
    await client.query("COMMIT");
    return {
      profileId: FEDERATION_PROFILE_ID,
      federationCode,
      valid: failure === null,
      verifiedEvents: failure ? Math.max(0, failure.sequence - (failure.reason === "LEDGER_HEAD_MISMATCH" ? 0 : 1)) : events.length,
      headSequence,
      headDigest: head.last_digest,
      failure,
      checkedAt: new Date().toISOString(),
    };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* preserve original */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("FEDERATION_LEDGER_VERIFY_FAILED", "No se pudo verificar el ledger federativo.", 503);
  } finally {
    client.release();
  }
}

export async function authenticateFederationNode(request: Request): Promise<SignedNodeRequest> {
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_SIGNED_BODY_BYTES) {
    throw new FederationRuntimeError("NODE_REQUEST_TOO_LARGE", "El cuerpo firmado supera el límite de 64 KiB.", 413);
  }
  let bodyValue: unknown;
  try {
    bodyValue = JSON.parse(rawBody) as unknown;
  } catch {
    throw new FederationRuntimeError("NODE_REQUEST_JSON_INVALID", "La solicitud firmada debe contener JSON válido.", 400);
  }
  if (!isRecord(bodyValue)) {
    throw new FederationRuntimeError("NODE_REQUEST_SCHEMA_INVALID", "La solicitud firmada debe ser un objeto JSON.", 422);
  }

  const nodeId = request.headers.get("x-tamv-node-id")?.trim() ?? "";
  const timestamp = request.headers.get("x-tamv-timestamp")?.trim() ?? "";
  const nonce = request.headers.get("x-tamv-nonce")?.trim() ?? "";
  const signatureText = request.headers.get("x-tamv-signature")?.trim() ?? "";
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u.test(nodeId) ||
      !/^\d{13}$/u.test(timestamp) ||
      !/^[A-Za-z0-9_-]{16,128}$/u.test(nonce) ||
      !/^[A-Za-z0-9_-]{80,100}$/u.test(signatureText)) {
    throw new FederationRuntimeError("NODE_AUTH_HEADERS_INVALID", "Faltan cabeceras de identidad o firma del nodo.", 401);
  }
  const now = Date.now();
  if (Math.abs(now - Number(timestamp)) > MAX_CLOCK_SKEW_MS) {
    throw new FederationRuntimeError("NODE_REQUEST_CLOCK_SKEW", "La firma está fuera de la ventana temporal permitida.", 401);
  }

  const registry = await pool.query(
`SELECT federation_code, public_key, key_thumbprint, allowed_tasks, status, last_seen_at
       FROM public.tamv_federation_nodes
      WHERE profile_id = $1 AND node_id = $2
      LIMIT 1`,
    [FEDERATION_PROFILE_ID, nodeId],
  );
  const row = registry.rows[0] as {
    federation_code: string;
    public_key: Buffer;
    key_thumbprint: string;
    allowed_tasks: string[];
    status: string;
    last_seen_at: Date | string | null;
  } | undefined;
  if (!row || row.status !== "active" || !isFederationCode(row.federation_code)) {
    throw new FederationRuntimeError("NODE_NOT_REGISTERED_OR_REVOKED", "El nodo no está registrado o su clave fue revocada.", 401);
  }

  const rawKey = Buffer.from(row.public_key);
  const keyThumbprint = createHash("sha256").update(rawKey).digest("hex");
  if (keyThumbprint !== row.key_thumbprint) {
    throw new FederationRuntimeError("NODE_KEY_REGISTRY_CORRUPT", "La huella de la clave no coincide con el registro.", 503);
  }
  const allowedTasks = Array.isArray(row.allowed_tasks) ? row.allowed_tasks.filter(isTask) : [];
  if (allowedTasks.length === 0 || allowedTasks.length !== row.allowed_tasks.length) {
    throw new FederationRuntimeError("NODE_TASK_CAPABILITIES_INVALID", "El registro de capacidades permitidas del nodo es inválido.", 503);
  }
  const signatureValid = verifyFederationNodeRequest({
    method: request.method,
    path: new URL(request.url).pathname,
    timestamp,
    nonce,
    nodeId,
    rawBody,
    publicKey: rawKey,
    signature: signatureText,
  });
  if (!signatureValid) {
    throw new FederationRuntimeError("NODE_SIGNATURE_INVALID", "La firma no corresponde a la clave pública registrada.", 401);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Serialize authentication with node revocation. A signature checked just
    // before a concurrent revoke must not be accepted after the revoke commits.
    const lockedNode = await client.query(
      `SELECT federation_code, status, public_key, key_thumbprint, allowed_tasks, last_seen_at
         FROM public.tamv_federation_nodes
        WHERE profile_id = $1 AND node_id = $2
        FOR UPDATE`,
      [FEDERATION_PROFILE_ID, nodeId],
    );
    const current = lockedNode.rows[0] as {
      federation_code: string;
      status: string;
      public_key: Buffer;
      key_thumbprint: string;
      allowed_tasks: string[];
      last_seen_at: Date | string | null;
    } | undefined;
    if (!current || current.status !== "active" ||
        createHash("sha256").update(Buffer.from(current.public_key)).digest("hex") !== current.key_thumbprint ||
        current.key_thumbprint !== keyThumbprint) {
      throw new FederationRuntimeError("NODE_NOT_REGISTERED_OR_REVOKED", "El nodo fue revocado o su identidad cambió durante la autenticación.", 401);
    }
    const currentAllowedTasks = Array.isArray(current.allowed_tasks) ? current.allowed_tasks.filter(isTask) : [];
    if (!isFederationCode(current.federation_code) || current.federation_code !== row.federation_code ||
        currentAllowedTasks.length === 0 || currentAllowedTasks.length !== current.allowed_tasks.length ||
        currentAllowedTasks.length !== allowedTasks.length ||
        currentAllowedTasks.some((task) => !allowedTasks.includes(task))) {
      throw new FederationRuntimeError("NODE_TASK_CAPABILITIES_INVALID", "El registro de capacidades permitidas del nodo es inválido.", 503);
    }
    try {
      await client.query(
        `INSERT INTO public.tamv_federation_node_nonces
          (profile_id, node_id, nonce, expires_at)
         VALUES ($1,$2,$3,$4)`,
        [FEDERATION_PROFILE_ID, nodeId, nonce, new Date(now + NONCE_TTL_MS)],
      );
    } catch (error) {
      if ((error as { code?: string })?.code === "23505") {
        throw new FederationRuntimeError("NODE_REQUEST_REPLAYED", "La solicitud firmada ya fue utilizada.", 409);
      }
      throw error;
    }
    const previousSeen = current.last_seen_at ? new Date(current.last_seen_at).getTime() : 0;
    await client.query(
      `UPDATE public.tamv_federation_nodes
          SET last_seen_at = clock_timestamp()
        WHERE profile_id = $1 AND node_id = $2 AND status = 'active'`,
      [FEDERATION_PROFILE_ID, nodeId],
    );
    if (!previousSeen || now - previousSeen > 120_000) {
      await appendFederationEvent(client, row.federation_code, "node.heartbeat.recovered", "node", nodeId, {
        nodeId,
        keyThumbprint,
      });
    }
    await client.query(
      `DELETE FROM public.tamv_federation_node_nonces
        WHERE profile_id = $1 AND node_id = $2 AND expires_at < clock_timestamp()`,
      [FEDERATION_PROFILE_ID, nodeId],
    );
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("NODE_AUTH_PERSISTENCE_FAILED", "No se pudo guardar el nonce anti-replay.", 503);
  } finally {
    client.release();
  }

  return {
    node: { nodeId, federationCode: row.federation_code, keyThumbprint, allowedTasks },
    body: bodyValue,
  };
}

export async function registerFederationNode(input: {
  nodeId: string;
  federationCode: FederationCode;
  publicKey: Buffer;
  allowedTasks: readonly FederationTask[];
  registeredBy: string;
}) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u.test(input.nodeId)) {
    throw new FederationRuntimeError("NODE_ID_INVALID", "Identificador de nodo inválido.", 422);
  }
  if (input.publicKey.byteLength !== 32) {
    throw new FederationRuntimeError("NODE_PUBLIC_KEY_INVALID", "La clave Ed25519 debe contener 32 bytes.", 422);
  }
  const allowedTasks = [...new Set(input.allowedTasks)];
  if (allowedTasks.length === 0 || allowedTasks.length !== input.allowedTasks.length ||
      !allowedTasks.every(isTask) ||
      !allowedTasks.includes("runtime.health") ||
      !allowedTasks.includes("federation.echo") ||
      !allowedTasks.every((task) => isFederationTaskAllowed(CANONICAL_FEDERATION_REGISTRY, input.federationCode, task))) {
    throw new FederationRuntimeError(
      "NODE_TASK_CAPABILITIES_INVALID",
      "Un nodo debe tener capacidades permitidas únicas e incluir runtime.health y federation.echo; knowledge.lookup sólo aplica a F4 e isabella.inference sólo a F5.",
      422,
    );
  }
  const keyThumbprint = createHash("sha256").update(input.publicKey).digest("hex");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setDomainScope(client, "*");
    const domain = await client.query(
      `SELECT status FROM public.tamv_federation_domains
        WHERE profile_id = $1 AND federation_code = $2 FOR KEY SHARE`,
      [FEDERATION_PROFILE_ID, input.federationCode],
    );
    if (domain.rows[0]?.status !== "active") {
      throw new FederationRuntimeError("FEDERATION_DOMAIN_DISABLED", "La federación no está activa.", 409);
    }
    await client.query(
      `INSERT INTO public.tamv_federation_nodes
        (profile_id, federation_code, node_id, public_key, key_thumbprint, allowed_tasks, registered_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [FEDERATION_PROFILE_ID, input.federationCode, input.nodeId, input.publicKey, keyThumbprint, allowedTasks, input.registeredBy],
    );
    await appendFederationEvent(client, input.federationCode, "node.registered", "user", input.registeredBy, {
      nodeId: input.nodeId, keyThumbprint,
    });
    await client.query("COMMIT");
    return { nodeId: input.nodeId, federationCode: input.federationCode, keyThumbprint, allowedTasks };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    if ((error as { code?: string })?.code === "23505") {
      throw new FederationRuntimeError("NODE_ID_OR_KEY_ALREADY_REGISTERED", "El nodo o la clave pública ya están registrados.", 409);
    }
    throw new FederationRuntimeError("NODE_REGISTRATION_FAILED", "No fue posible registrar el nodo.", 503);
  } finally {
    client.release();
  }
}

export async function revokeFederationNode(nodeId: string, actorUserId: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setDomainScope(client, "*");
    const result = await client.query(
      `UPDATE public.tamv_federation_nodes
          SET status = 'revoked', revoked_at = clock_timestamp()
        WHERE profile_id = $1 AND node_id = $2 AND status = 'active'
        RETURNING federation_code`,
      [FEDERATION_PROFILE_ID, nodeId],
    );
    const code = result.rows[0]?.federation_code;
    if (!isFederationCode(code)) {
      throw new FederationRuntimeError("NODE_NOT_ACTIVE", "El nodo no existe o ya está revocado.", 404);
    }
    await appendFederationEvent(client, code, "node.revoked", "user", actorUserId, { nodeId });
    await client.query(
      `UPDATE public.tamv_federation_jobs
          SET status = 'retry_wait', leased_by = NULL, lease_token = NULL,
              lease_expires_at = NULL, available_at = clock_timestamp(),
              updated_at = clock_timestamp(), error_code = 'NODE_REVOKED'
        WHERE profile_id = $1 AND federation_code = $2 AND leased_by = $3 AND status = 'leased'`,
      [FEDERATION_PROFILE_ID, code, nodeId],
    );
    await client.query("COMMIT");
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("NODE_REVOCATION_FAILED", "No fue posible revocar el nodo.", 503);
  } finally {
    client.release();
  }
}

export async function enqueueFederationJob(input: {
  federationCode: FederationCode;
  taskType: FederationTask;
  payload: Record<string, unknown>;
  requestedBy: string;
}) {
  if (!isTask(input.taskType)) {
    throw new FederationRuntimeError("FEDERATION_TASK_NOT_ALLOWED", "Tipo de tarea no permitido.", 422);
  }
  if (!isFederationTaskAllowed(CANONICAL_FEDERATION_REGISTRY, input.federationCode, input.taskType)) {
    if (input.taskType === "knowledge.lookup") {
      throw new FederationRuntimeError("FEDERATION_TASK_WRONG_DOMAIN", "knowledge.lookup sólo puede ejecutarse en F4.", 409);
    }
    if (input.taskType === "isabella.inference") {
      throw new FederationRuntimeError("FEDERATION_TASK_WRONG_DOMAIN", "isabella.inference sólo puede ejecutarse en F5.", 409);
    }
    throw new FederationRuntimeError("FEDERATION_TASK_WRONG_DOMAIN", "La tarea no está permitida para la federación seleccionada.", 409);
  }
  const payloadCanonical = canonicalJson(input.payload);
  if (Buffer.byteLength(payloadCanonical, "utf8") > 32 * 1024) {
    throw new FederationRuntimeError("FEDERATION_JOB_PAYLOAD_TOO_LARGE", "La tarea supera 32 KiB.", 413);
  }
  const jobId = randomUUID();
  const payloadSha256 = sha256Hex(payloadCanonical);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setDomainScope(client, "*");
    const domain = await client.query(
      `SELECT status FROM public.tamv_federation_domains
        WHERE profile_id = $1 AND federation_code = $2 FOR KEY SHARE`,
      [FEDERATION_PROFILE_ID, input.federationCode],
    );
    if (domain.rows[0]?.status !== "active") {
      throw new FederationRuntimeError("FEDERATION_DOMAIN_DISABLED", "La federación no está activa.", 409);
    }
    await client.query(
      `INSERT INTO public.tamv_federation_jobs
        (job_id, profile_id, federation_code, task_type, payload, payload_sha256, requested_by)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
      [jobId, FEDERATION_PROFILE_ID, input.federationCode, input.taskType, payloadCanonical, payloadSha256, input.requestedBy],
    );
    await appendFederationEvent(client, input.federationCode, "job.queued", "user", input.requestedBy, {
      jobId, taskType: input.taskType, payloadSha256,
    });
    await client.query("COMMIT");
    return { jobId, payloadSha256, status: "queued" as const };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("FEDERATION_JOB_ENQUEUE_FAILED", "No fue posible encolar la tarea.", 503);
  } finally {
    client.release();
  }
}

export async function claimFederationJob(node: FederationNodeIdentity, supportedTasks: readonly FederationTask[], requestedLimit: number): Promise<ClaimedFederationJob | null> {
  if (supportedTasks.length === 0 || !supportedTasks.every(isTask)) throw new FederationRuntimeError("NODE_TASK_CAPABILITIES_INVALID", "El nodo debe declarar tareas soportadas válidas.", 422);
  if (!supportedTasks.every((task) => node.allowedTasks.includes(task))) {
    throw new FederationRuntimeError("NODE_TASK_CAPABILITY_ESCALATION", "El nodo solicitó capacidades que el administrador no autorizó.", 403);
  }
  const limit = Math.max(1, Math.min(3, Math.floor(requestedLimit)));
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setDomainScope(client, node.federationCode);
    const exhausted = await client.query(
      `UPDATE public.tamv_federation_jobs
          SET status = 'dead_letter', leased_by = NULL, lease_token = NULL,
              lease_expires_at = NULL, error_code = coalesce(error_code, 'ATTEMPTS_EXHAUSTED'),
              updated_at = clock_timestamp(), completed_at = clock_timestamp()
        WHERE profile_id = $1 AND federation_code = $2
          AND attempts >= max_attempts
          AND (status IN ('queued','retry_wait') OR (status = 'leased' AND lease_expires_at <= clock_timestamp()))
        RETURNING job_id, task_type`,
      [FEDERATION_PROFILE_ID, node.federationCode],
    );
    for (const row of exhausted.rows as Array<{ job_id: string; task_type: string }>) {
      await appendFederationEvent(client, node.federationCode, "job.dead_letter", "node", node.nodeId, {
        jobId: row.job_id, taskType: row.task_type, reason: "ATTEMPTS_EXHAUSTED",
      });
    }

    const selected = await client.query(
      `SELECT job_id, task_type, payload, payload_sha256
         FROM public.tamv_federation_jobs
        WHERE profile_id = $1 AND federation_code = $2
          AND attempts < max_attempts AND available_at <= clock_timestamp()
          AND task_type = ANY($3::text[])
          AND (status IN ('queued','retry_wait') OR (status = 'leased' AND lease_expires_at <= clock_timestamp()))
        ORDER BY available_at ASC, created_at ASC
        FOR UPDATE SKIP LOCKED LIMIT $4`,
      [FEDERATION_PROFILE_ID, node.federationCode, [...new Set(supportedTasks)], limit],
    );
    const row = selected.rows[0] as {
      job_id: string; task_type: string; payload: Record<string, unknown>; payload_sha256: string;
    } | undefined;
    if (!row) {
      await client.query("COMMIT");
      return null;
    }
    if (!isTask(row.task_type)) {
      await client.query(
        `UPDATE public.tamv_federation_jobs
            SET status = 'dead_letter', error_code = 'TASK_TYPE_NOT_ALLOWED',
                updated_at = clock_timestamp(), completed_at = clock_timestamp()
          WHERE job_id = $1`,
        [row.job_id],
      );
      await appendFederationEvent(client, node.federationCode, "job.dead_letter", "node", node.nodeId, {
        jobId: row.job_id, reason: "TASK_TYPE_NOT_ALLOWED",
      });
      await client.query("COMMIT");
      return null;
    }

    const leaseToken = randomUUID();
    const updated = await client.query(
      `UPDATE public.tamv_federation_jobs
          SET status = 'leased', attempts = attempts + 1,
              leased_by = $2, lease_token = $3,
              lease_expires_at = clock_timestamp() + interval '90 seconds',
              updated_at = clock_timestamp(), error_code = NULL
        WHERE job_id = $1
        RETURNING lease_expires_at, attempts`,
      [row.job_id, node.nodeId, leaseToken],
    );
    const lease = updated.rows[0] as { lease_expires_at: Date | string; attempts: number } | undefined;
    if (!lease) throw new FederationRuntimeError("FEDERATION_JOB_CLAIM_FAILED", "No fue posible adquirir el lease.", 503);
    await appendFederationEvent(client, node.federationCode, "job.leased", "node", node.nodeId, {
      jobId: row.job_id, taskType: row.task_type, attempt: Number(lease.attempts),
    });
    await client.query("COMMIT");
    return {
      jobId: row.job_id,
      profileId: FEDERATION_PROFILE_ID,
      federationCode: node.federationCode,
      taskType: row.task_type,
      payload: row.payload,
      payloadSha256: row.payload_sha256,
      leaseToken,
      leaseExpiresAt: new Date(lease.lease_expires_at).toISOString(),
      attempt: Number(lease.attempts),
    };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("FEDERATION_JOB_CLAIM_FAILED", "No fue posible reclamar la tarea.", 503);
  } finally {
    client.release();
  }
}

export async function completeFederationJob(input: {
  node: FederationNodeIdentity;
  jobId: string;
  leaseToken: string;
  succeeded: boolean;
  result?: Record<string, unknown>;
  errorCode?: string;
}) {
  const resultCanonical = input.result ? canonicalJson(input.result) : null;
  if (resultCanonical && Buffer.byteLength(resultCanonical, "utf8") > 32 * 1024) {
    throw new FederationRuntimeError("FEDERATION_JOB_RESULT_TOO_LARGE", "El resultado supera 32 KiB.", 413);
  }
  const resultSha256 = resultCanonical ? sha256Hex(resultCanonical) : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setDomainScope(client, input.node.federationCode);
    const selected = await client.query(
      `SELECT status, attempts, max_attempts, leased_by, lease_token, lease_expires_at, task_type
         FROM public.tamv_federation_jobs
        WHERE profile_id = $1 AND federation_code = $2 AND job_id = $3
        FOR UPDATE`,
      [FEDERATION_PROFILE_ID, input.node.federationCode, input.jobId],
    );
    const job = selected.rows[0] as {
      status: string; attempts: number; max_attempts: number;
      leased_by: string | null; lease_token: string | null;
      lease_expires_at: Date | string | null; task_type: string;
    } | undefined;
    if (!job) throw new FederationRuntimeError("FEDERATION_JOB_NOT_FOUND", "La tarea no existe en esta federación.", 404);
    if (job.status !== "leased" || job.leased_by !== input.node.nodeId || job.lease_token !== input.leaseToken) {
      throw new FederationRuntimeError("FEDERATION_JOB_LEASE_MISMATCH", "El nodo no posee el lease de esta tarea.", 409);
    }
    if (!job.lease_expires_at || new Date(job.lease_expires_at).getTime() <= Date.now()) {
      throw new FederationRuntimeError("FEDERATION_JOB_LEASE_EXPIRED", "El lease expiró; reclama la tarea de nuevo.", 409);
    }

    let status: string;
    let retryAt: string | undefined;
    if (input.succeeded) {
      status = "succeeded";
      await client.query(
        `UPDATE public.tamv_federation_jobs
            SET status = 'succeeded', result = $2::jsonb, result_sha256 = $3,
                leased_by = NULL, lease_token = NULL, lease_expires_at = NULL,
                updated_at = clock_timestamp(), completed_at = clock_timestamp(), error_code = NULL
          WHERE job_id = $1`,
        [input.jobId, resultCanonical, resultSha256],
      );
    } else {
      status = Number(job.attempts) >= Number(job.max_attempts) ? "dead_letter" : "retry_wait";
      const delaySeconds = Math.min(900, 15 * (2 ** Math.max(0, Number(job.attempts) - 1)));
      const retryResult = await client.query(
        `UPDATE public.tamv_federation_jobs
            SET status = $2,
                available_at = CASE WHEN $2 = 'retry_wait'
                  THEN clock_timestamp() + ($3::text || ' seconds')::interval ELSE available_at END,
                leased_by = NULL, lease_token = NULL, lease_expires_at = NULL,
                error_code = $4, updated_at = clock_timestamp(),
                completed_at = CASE WHEN $2 = 'dead_letter' THEN clock_timestamp() ELSE NULL END
          WHERE job_id = $1 RETURNING available_at`,
        [input.jobId, status, delaySeconds, (input.errorCode ?? "NODE_TASK_FAILED").slice(0, 128)],
      );
      if (status === "retry_wait" && retryResult.rows[0]?.available_at) {
        retryAt = new Date(retryResult.rows[0].available_at).toISOString();
      }
    }
    await appendFederationEvent(
      client,
      input.node.federationCode,
      input.succeeded ? "job.succeeded" : status === "dead_letter" ? "job.dead_letter" : "job.retry_scheduled",
      "node",
      input.node.nodeId,
      {
        jobId: input.jobId,
        taskType: job.task_type,
        status,
        attempt: Number(job.attempts),
        ...(resultSha256 ? { resultSha256 } : {}),
        ...(!input.succeeded ? { errorCode: (input.errorCode ?? "NODE_TASK_FAILED").slice(0, 128) } : {}),
      },
    );
    await client.query("COMMIT");
    return {
      jobId: input.jobId,
      status,
      ...(resultSha256 ? { resultSha256 } : {}),
      ...(retryAt ? { retryAt } : {}),
    };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* keep primary error */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("FEDERATION_JOB_COMPLETE_FAILED", "No fue posible cerrar la tarea.", 503);
  } finally {
    client.release();
  }
}

export async function hasLiveFederationTaskWorker(
  federationCode: FederationCode,
  taskType: FederationTask,
): Promise<boolean> {
  if (!isFederationCode(federationCode) || !isTask(taskType)) return false;
  const result = await pool.query(
    `SELECT EXISTS (
       SELECT 1
         FROM public.tamv_federation_nodes
        WHERE profile_id = $1
          AND federation_code = $2
          AND status = 'active'
          AND last_seen_at >= clock_timestamp() - interval '90 seconds'
          AND allowed_tasks @> ARRAY[$3]::text[]
          AND capabilities->'tasks' @> $4::jsonb
     ) AS available`,
    [FEDERATION_PROFILE_ID, federationCode, taskType, JSON.stringify([taskType])],
  );
  return result.rows[0]?.available === true;
}

export async function readFederationRuntimeStatus(): Promise<Array<Record<string, unknown>>> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    // The jobs table uses FORCE ROW LEVEL SECURITY. This server-side status
    // aggregation is an administrative cross-domain read, so scope it explicitly
    // inside this transaction rather than relying on a connection default.
    await setDomainScope(client, "*");
    const result = await client.query(
      `SELECT d.federation_code, d.display_name, d.responsibility, d.status,
              count(DISTINCT n.node_id) FILTER (
                WHERE n.status = 'active' AND n.last_seen_at >= clock_timestamp() - interval '90 seconds'
              )::integer AS live_nodes,
              count(DISTINCT n.node_id) FILTER (WHERE n.status = 'active')::integer AS registered_nodes,
              count(DISTINCT j.job_id) FILTER (WHERE j.status IN ('queued','retry_wait'))::integer AS queued_jobs,
              count(DISTINCT j.job_id) FILTER (WHERE j.status = 'leased')::integer AS leased_jobs,
              count(DISTINCT j.job_id) FILTER (WHERE j.status = 'dead_letter')::integer AS dead_letter_jobs,
              h.last_sequence AS evidence_sequence, h.last_digest AS evidence_head
         FROM public.tamv_federation_domains d
         LEFT JOIN public.tamv_federation_nodes n
           ON n.profile_id = d.profile_id AND n.federation_code = d.federation_code
         LEFT JOIN public.tamv_federation_jobs j
           ON j.profile_id = d.profile_id AND j.federation_code = d.federation_code
         LEFT JOIN public.tamv_federation_event_heads h
           ON h.profile_id = d.profile_id AND h.federation_code = d.federation_code
        WHERE d.profile_id = $1
        GROUP BY d.federation_code, d.display_name, d.responsibility, d.status,
                 h.last_sequence, h.last_digest
        ORDER BY d.federation_code`,
      [FEDERATION_PROFILE_ID],
    );
    await client.query("COMMIT");
    return result.rows.map((row) => ({
      code: row.federation_code,
      name: row.display_name,
      responsibility: row.responsibility,
      status: row.status,
      liveNodes: Number(row.live_nodes),
      registeredNodes: Number(row.registered_nodes),
      queuedJobs: Number(row.queued_jobs),
      leasedJobs: Number(row.leased_jobs),
      deadLetterJobs: Number(row.dead_letter_jobs),
      evidenceSequence: Number(row.evidence_sequence ?? 0),
      evidenceHead: row.evidence_head ?? null,
    }));
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { /* preserve original */ }
    if (error instanceof FederationRuntimeError) throw error;
    throw new FederationRuntimeError("FEDERATION_STATUS_QUERY_FAILED", "No se pudo consultar el estado de las siete federaciones.", 503);
  } finally {
    client.release();
  }
}
