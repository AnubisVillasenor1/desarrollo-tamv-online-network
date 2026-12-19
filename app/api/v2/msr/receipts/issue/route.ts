import { createHash, createPrivateKey, createPublicKey, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { msrIdempotencyKeys, msrOutbox, msrReceipts } from "@/lib/db/schema/msr-v2";
import { isSameOriginRequest, readJsonBody, RequestBodyError } from "@/lib/http";
import { canonicalJson, domainDigest, sha256Hex } from "@/lib/msr/v2/canonical.ts";
import {
  sealReceipt,
  scanReceiptPrivacy,
  type MsrReceipt,
  type ReceiptDraft,
  type ReceiptState,
} from "@/lib/msr/v2/receipts.ts";
import {
  loadTrustedPolicyRegistry,
  receiptStateForPolicyAction,
  resolvePolicyEvaluation,
  type PolicyReference,
} from "@/lib/msr/v2/policy-registry.ts";
import type { PolicyEvaluation } from "@/lib/msr/v2/policy.ts";
import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
import { and, eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const inputSchema = z.object({
  idempotencyScope: z.string().trim().min(1).max(128),
  idempotencyKey: z.string().trim().min(1).max(256),
  operation: z.string().trim().min(1).max(128),
  policyId: z.string().trim().min(1).max(128),
  policyVersion: z.string().trim().min(1).max(32),
  policyDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/u),
  payload: z.record(z.string(), z.unknown()),
}).strict();

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Content-Type": "application/json; charset=utf-8",
};

function hasPrototypeMutationKey(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some(hasPrototypeMutationKey);
  return Object.entries(value as Record<string, unknown>).some(
    ([key, child]) => key === "__proto__" || hasPrototypeMutationKey(child),
  );
}

function problem(status: number, code: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    { status, headers: { ...NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

function signingConfig() {
  const keyId = process.env.MSR_V2_SIGNING_KEY_ID?.trim();
  const privateKeyPem = process.env.MSR_V2_SIGNING_PRIVATE_KEY?.replace(/\\n/gu, "\n");
  const chainId = process.env.MSR_V2_CHAIN_ID?.trim();
  if (!keyId || !privateKeyPem || !chainId) return null;

  const privateKey = createPrivateKey(privateKeyPem);
  if (privateKey.asymmetricKeyType !== "ed25519") return null;
  const publicKey = createPublicKey(privateKey);
  if (publicKey.asymmetricKeyType !== "ed25519") return null;
  const publicKeyFingerprint = createHash("sha256")
    .update(publicKey.export({ type: "spki", format: "der" }))
    .digest("hex");
  return { keyId, privateKeyPem, chainId, publicKeyFingerprint };
}

/**
 * Issues a signed receipt for an authenticated submission. When a trusted
 * server-side policy registry (`MSR_V2_POLICY_REGISTRY_FILE`) is configured,
 * the referenced policy is resolved by id/version/digest and evaluated
 * fail-closed before the receipt state is chosen. Without a registry the
 * receipt remains MANUAL_REVIEW and reports `policy_evaluated: false`.
 * Receipt issuance never claims Merkle checkpoint inclusion or business
 * execution.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return problem(403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.");

  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return problem(503, "AUTH_UNAVAILABLE", "No fue posible comprobar la sesión.");
  }
  if (!session?.user) return problem(401, "AUTH_REQUIRED", "Inicia sesión para emitir evidencia MSR.");

  const rateLimited = await enforcePublicRateLimit(request, {
    scope: "msr-v2-receipt-issue",
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (rateLimited) return rateLimited;

  let body: unknown;
  try {
    body = await readJsonBody(request, 128 * 1024);
  } catch (error) {
    const status = error instanceof RequestBodyError
      ? error.code === "payload_too_large" ? 413 : error.code === "unsupported_media_type" ? 415 : 400
      : 400;
    return problem(
      status,
      error instanceof RequestBodyError ? error.code.toUpperCase() : "INVALID_REQUEST_BODY",
      error instanceof RequestBodyError ? error.message : "La solicitud debe contener JSON válido.",
    );
  }

  if (hasPrototypeMutationKey(body)) {
    return problem(400, "UNSAFE_OBJECT_KEY", "La solicitud contiene una clave de objeto no admitida.");
  }

  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return problem(400, "VALIDATION_FAILED", parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; "));
  }

  let canonicalPayload: string;
  let requestHash: string;
  try {
    canonicalPayload = canonicalJson(parsed.data.payload);
    requestHash = sha256Hex(canonicalJson({
      idempotencyScope: parsed.data.idempotencyScope,
      operation: parsed.data.operation,
      policyId: parsed.data.policyId,
      policyVersion: parsed.data.policyVersion,
      policyDigest: parsed.data.policyDigest,
      payload: parsed.data.payload,
    }));
  } catch {
    return problem(400, "PAYLOAD_NOT_CANONICALIZABLE", "El payload contiene valores que no pertenecen al modelo JSON admitido.");
  }

  const privacyFindings = scanReceiptPrivacy({
    idempotencyScope: parsed.data.idempotencyScope,
    operation: parsed.data.operation,
    policyId: parsed.data.policyId,
    policyVersion: parsed.data.policyVersion,
    policyDigest: parsed.data.policyDigest,
    payload: parsed.data.payload,
  });
  if (privacyFindings.length > 0) {
    return problem(422, "PAYLOAD_PRIVACY_REVIEW_REQUIRED", "La solicitud parece contener datos personales o secretos; transmite únicamente los datos mínimos necesarios.");
  }

  let signer: ReturnType<typeof signingConfig>;
  try {
    signer = signingConfig();
  } catch {
    signer = null;
  }
  if (!signer) {
    return problem(503, "MSR_SIGNING_NOT_CONFIGURED", "La emisión está deshabilitada hasta configurar una clave Ed25519 y MSR_V2_CHAIN_ID en el servidor.");
  }

  const registryLoad = loadTrustedPolicyRegistry(process.env);
  if (registryLoad.configured && !registryLoad.ok) {
    return problem(
      503,
      "MSR_POLICY_REGISTRY_INVALID",
      "El registro confiable de políticas del servidor no está disponible o es inválido; la emisión se deniega (fail-closed).",
    );
  }

  const now = new Date();
  const payloadDigest = domainDigest("REQUEST_PAYLOAD", "MSR-RECEIPT-V2", parsed.data.payload);
  let policyEvaluation: PolicyEvaluation | null = null;
  let receiptState: ReceiptState = "MANUAL_REVIEW";
  if (registryLoad.configured && registryLoad.ok) {
    const reference: PolicyReference = {
      policy_id: parsed.data.policyId,
      policy_version: parsed.data.policyVersion,
      policy_digest: parsed.data.policyDigest,
    };
    const resolution = resolvePolicyEvaluation(
      registryLoad.registry,
      reference,
      {
        tenant_id: "default",
        principal_id: session.user.id,
        operation_type: parsed.data.operation,
        request_digest: payloadDigest,
      },
      now,
    );
    if (!resolution.ok) {
      return problem(
        422,
        resolution.code,
        `${resolution.detail} La emisión se deniega (fail-closed).`,
      );
    }
    policyEvaluation = resolution.evaluation;
    receiptState = receiptStateForPolicyAction(policyEvaluation.action);
  }

  const receiptId = `MSR-RECEIPT-V2-${randomUUID()}`;
  const draft: ReceiptDraft = {
    receipt_version: "MSR-RECEIPT-V2",
    receipt_id: receiptId,
    operation_id: randomUUID(),
    tenant_reference: "default",
    principal_reference: domainDigest("PRINCIPAL_REFERENCE", "TAMV-ID-V1", { principal_id: session.user.id }),
    operation_type: parsed.data.operation,
    request_digest: payloadDigest,
    canonicalization: "RFC8785-JCS",
    domain_separator: "TAMV-MSR-V2",
    policy: {
      policy_id: parsed.data.policyId,
      policy_version: parsed.data.policyVersion,
      policy_digest: parsed.data.policyDigest,
    },
    ...(policyEvaluation
      ? {
          policy_evaluation: {
            action: policyEvaluation.action,
            decision_class: policyEvaluation.decision_class,
            policy_digest: policyEvaluation.policy_digest,
            operation_digest: policyEvaluation.operation_digest,
            evaluated_at: policyEvaluation.evaluated_at,
            matched_rules: policyEvaluation.matched_rules.slice(0, 64),
            failures: policyEvaluation.failures.slice(0, 32),
            requires_human_approval: policyEvaluation.requires_human_approval,
          },
        }
      : {}),
    state: receiptState,
    finality_level: "LOCAL_DURABLE",
    chain_id: signer.chainId,
    issued_at: now.toISOString(),
    expires_at: null,
    verification: { public_verification: false },
  };

  let receipt: MsrReceipt;
  try {
    receipt = sealReceipt(draft, {
      key_id: signer.keyId,
      private_key: signer.privateKeyPem,
      scheme: "Ed25519",
    });
  } catch {
    return problem(503, "MSR_SIGNING_FAILED", "No fue posible firmar el recibo con la clave configurada.");
  }

  const signature = receipt.signature_set[0];
  if (!signature) return problem(500, "MSR_SIGNATURE_MISSING", "No se produjo una firma para el recibo.");

  const responsePayload = {
    success: true,
    receipt,
    trust_model: policyEvaluation ? "server_signed_policy_evaluated_submission" : "server_signed_submission",
    policy_evaluated: policyEvaluation !== null,
    policy_decision: policyEvaluation?.action ?? null,
    authorized: policyEvaluation?.action === "ALLOW",
    checkpoint_included: false,
    note: policyEvaluation
      ? "El recibo prueba la integridad de la solicitud recibida, la firma del servidor y el resultado del evaluador confiable de políticas; no acredita inclusión en un checkpoint Merkle ni ejecución de la operación de negocio."
      : "El recibo prueba la integridad de la solicitud recibida y la firma del servidor; no acredita autorización de la política ni inclusión en un checkpoint Merkle.",
  };

  try {
    const result = await db.transaction(async (tx) => {
      const inserted = await tx.insert(msrIdempotencyKeys).values({
        tenantId: "default",
        principalId: session.user.id,
        idempotencyScope: parsed.data.idempotencyScope,
        idempotencyKey: parsed.data.idempotencyKey,
        requestHash,
        status: "processing",
      }).onConflictDoNothing().returning({ id: msrIdempotencyKeys.id });

      if (inserted.length === 0) {
        const existing = await tx.select().from(msrIdempotencyKeys).where(and(
          eq(msrIdempotencyKeys.tenantId, "default"),
          eq(msrIdempotencyKeys.principalId, session.user.id),
          eq(msrIdempotencyKeys.idempotencyScope, parsed.data.idempotencyScope),
          eq(msrIdempotencyKeys.idempotencyKey, parsed.data.idempotencyKey),
        )).limit(1);
        const row = existing[0];
        if (!row) throw new Error("MSR_IDEMPOTENCY_CONFLICT");
        if (row.requestHash !== requestHash) throw new Error("MSR_IDEMPOTENCY_KEY_REUSED");
        if (row.status !== "completed" || !row.responseBody) throw new Error("MSR_IDEMPOTENCY_IN_PROGRESS");
        return {
          cached: true,
          statusCode: Number(row.responseStatusCode ?? 201),
          body: row.responseBody,
        };
      }

      await tx.insert(msrReceipts).values({
        id: receipt.receipt_id,
        tenantId: "default",
        principalId: session.user.id,
        operation: parsed.data.operation,
        policyId: parsed.data.policyId,
        policyVersion: parsed.data.policyVersion,
        canonicalPayloadHash: payloadDigest.slice("sha256:".length),
        checkpointRoot: null,
        merkleLeafIndex: null,
        evidenceState: receipt.state,
        signatureAlgorithm: "Ed25519",
        signatureValue: signature.signature,
        publicKeyFingerprint: signer.publicKeyFingerprint,
        payloadMetadata: {
          payloadBytes: Buffer.byteLength(canonicalPayload, "utf8"),
          payloadDigest,
          operation: parsed.data.operation,
        },
        receipt: receipt as unknown as Record<string, unknown>,
      });

      await tx.insert(msrOutbox).values({
        receiptId: receipt.receipt_id,
        eventType: "MSR_RECEIPT_ISSUED",
        payload: {
          receiptId: receipt.receipt_id,
          receiptDigest: receipt.verification.receipt_digest,
          chainId: receipt.chain_id,
        },
      });

      await tx.update(msrIdempotencyKeys).set({
        status: "completed",
        responseStatusCode: "201",
        responseBody: responsePayload,
        updatedAt: new Date(),
      }).where(and(
        eq(msrIdempotencyKeys.tenantId, "default"),
        eq(msrIdempotencyKeys.principalId, session.user.id),
        eq(msrIdempotencyKeys.idempotencyScope, parsed.data.idempotencyScope),
        eq(msrIdempotencyKeys.idempotencyKey, parsed.data.idempotencyKey),
      ));

      return { cached: false, statusCode: 201, body: responsePayload };
    });

    return NextResponse.json(result.body, {
      status: result.statusCode,
      headers: { ...NO_STORE, "Idempotency-Replayed": String(result.cached) },
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "MSR_IDEMPOTENCY_KEY_REUSED") {
      return problem(409, "IDEMPOTENCY_KEY_REUSED", "La clave de idempotencia ya se utilizó con una solicitud diferente.");
    }
    if (code === "MSR_IDEMPOTENCY_IN_PROGRESS" || code === "MSR_IDEMPOTENCY_CONFLICT") {
      return problem(409, "IDEMPOTENCY_IN_PROGRESS", "La operación con esta clave no tiene una respuesta recuperable; reintenta la misma solicitud.");
    }
    console.error("MSR receipt issuance failed", {
      errorType: error instanceof Error ? error.name : "unknown",
      digestPrefix: requestHash.slice(0, 12),
    });
    return problem(503, "MSR_PERSISTENCE_UNAVAILABLE", "No fue posible persistir el recibo y el evento outbox. La transacción se revirtió; puedes reintentar con la misma clave.");
  }
}
