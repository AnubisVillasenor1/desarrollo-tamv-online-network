import { createHash } from "node:crypto";
import { z } from "zod";
import { CANONICAL_FEDERATION_CODES, type CanonicalFederationCode } from "./canonical-registry.ts";

export type FederationCode = CanonicalFederationCode;
const FEDERATION_CODES = CANONICAL_FEDERATION_CODES;

export const DOMAIN_OPERATION_CONTRACT = "TAMV.FEDERATION.DOMAIN_OPERATION.V1" as const;
const MAX_INPUT_BYTES = 16 * 1024;
const identifier = z.string().trim().min(3).max(128).regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]*$/u);
const digest = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

const operations = {
  F1: z.object({ operation: z.literal("credential.inspect"), credentialId: identifier, subjectRef: identifier, issuerRef: identifier, claims: z.array(z.string().trim().min(1).max(80)).max(32) }).strict(),
  F2: z.object({ operation: z.literal("policy.evaluate"), action: z.enum(["read.public", "read.private", "publish.content", "moderate.content", "manage.federation"]), resourceVisibility: z.enum(["public", "member", "restricted"]) }).strict(),
  F3: z.object({ operation: z.literal("compute.plan"), cpu: z.number().int().min(1).max(64), memoryMiB: z.number().int().min(128).max(131072), timeoutSeconds: z.number().int().min(1).max(900), network: z.enum(["disabled", "allowlisted"]) }).strict(),
  F4: z.object({ operation: z.literal("knowledge.digest"), documentId: identifier, sourceUri: z.string().url().max(2048).refine((value) => new URL(value).protocol === "https:", "sourceUri debe usar HTTPS."), mediaType: z.string().trim().min(3).max(120), content: z.string().min(1).max(12000), declaredSha256: z.string().regex(/^[a-f0-9]{64}$/u).optional() }).strict(),
  F5: z.object({ operation: z.literal("inference.enqueue") }).strict(),
  F6: z.object({ operation: z.literal("economy.quote"), amountMinor: z.number().int().min(1).max(100_000_000), currency: z.enum(["MXN", "USD"]), feeBasisPoints: z.number().int().min(0).max(1000) }).strict(),
  F7: z.object({ operation: z.literal("interaction.validate"), eventId: identifier, eventType: z.enum(["view", "search", "select", "submit"]), occurredAt: z.string().datetime({ offset: true }), locale: z.enum(["es-MX", "en-US"]), payload: z.record(z.string(), z.union([z.string().max(500), z.number().finite(), z.boolean(), z.null()])).default({}) }).strict(),
} as const;

export type DomainOperationInput = {
  [K in FederationCode]: z.infer<(typeof operations)[K]>
}[FederationCode];

export class DomainOperationError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, message: string, status = 422) {
    super(message);
    this.name = "DomainOperationError";
    this.code = code;
    this.status = status;
  }
}

function recordHash(value: unknown): string {
  return digest(JSON.stringify(value) ?? "null");
}

export function executeFederationDomainOperation(code: FederationCode, rawInput: unknown, context: { actorRole?: string } = {}) {
  if (!(FEDERATION_CODES as readonly string[]).includes(code)) {
    throw new DomainOperationError("FEDERATION_CODE_INVALID", "Código de federación desconocido.");
  }
  const encoded = JSON.stringify(rawInput);
  if (Buffer.byteLength(encoded ?? "", "utf8") > MAX_INPUT_BYTES) {
    throw new DomainOperationError("DOMAIN_INPUT_TOO_LARGE", "La operación supera 16 KiB.", 413);
  }
  const parsed = operations[code].safeParse(rawInput);
  if (!parsed.success) {
    throw new DomainOperationError("DOMAIN_INPUT_INVALID", "La entrada no cumple el contrato de la federación.");
  }
  const input = parsed.data;

  switch (code) {
    case "F1": {
      const value = input as z.infer<typeof operations.F1>;
      return {
        contract: DOMAIN_OPERATION_CONTRACT, federationCode: code, operation: value.operation,
        credentialId: value.credentialId, subjectRef: value.subjectRef, issuerRef: value.issuerRef,
        claimsCount: value.claims.length, claimsDigest: recordHash([...value.claims].sort()),
        verified: false, decision: "metadata_validated",
        limitation: "La validación estructural no demuestra identidad, firma del emisor ni revocación.",
      };
    }
    case "F2": {
      const value = input as z.infer<typeof operations.F2>;
      const roleRank = { anonymous: 0, member: 1, researcher: 2, moderator: 3, admin: 4 } as const;
      const trustedRole = Object.hasOwn(roleRank, context.actorRole ?? "") ? context.actorRole as keyof typeof roleRank : "anonymous";
      const minimumRole = { "read.public": 0, "read.private": 1, "publish.content": 1, "moderate.content": 3, "manage.federation": 4 } as const;
      const permitted = roleRank[trustedRole] >= minimumRole[value.action]
        && (value.action !== "read.private" || value.resourceVisibility !== "restricted" || roleRank[trustedRole] >= 2)
        && (value.action !== "publish.content" || value.resourceVisibility !== "restricted");
      return { contract: DOMAIN_OPERATION_CONTRACT, federationCode: code, operation: value.operation, decision: permitted ? "allow" : "deny", permitted, policyVersion: "tamv-f2-baseline-1", actorRole: trustedRole, failClosed: true, inputDigest: recordHash(value), note: "Evaluación de política base; las políticas institucionales adicionales deben aplicarse antes de autorizar acciones con efectos." };
    }
    case "F3": {
      const value = input as z.infer<typeof operations.F3>;
      const withinInteractiveBudget = value.cpu <= 8 && value.memoryMiB <= 16384 && value.timeoutSeconds <= 300;
      return { contract: DOMAIN_OPERATION_CONTRACT, federationCode: code, operation: value.operation, acceptedForPlanning: true, requiresElevatedPool: !withinInteractiveBudget, limits: { cpu: 64, memoryMiB: 131072, timeoutSeconds: 900 }, network: value.network, executionStarted: false, planDigest: recordHash(value) };
    }
    case "F4": {
      const value = input as z.infer<typeof operations.F4>;
      const contentSha256 = digest(value.content);
      const declaredMatches = value.declaredSha256 === undefined || value.declaredSha256 === contentSha256;
      return { contract: DOMAIN_OPERATION_CONTRACT, federationCode: code, operation: value.operation, documentId: value.documentId, sourceUri: value.sourceUri, mediaType: value.mediaType, contentSha256, declaredMatches, acceptedForIndexing: declaredMatches, provenanceState: "caller_declared_unverified", indexUpdated: false };
    }
    case "F5":
      throw new DomainOperationError("F5_GOVERNED_ROUTE_REQUIRED", "La inferencia F5 debe pasar por /api/v1/federation/isabella/chat, con consentimiento y M.U.O.; este endpoint no puede eludir esa compuerta.", 409);
    case "F6": {
      const value = input as z.infer<typeof operations.F6>;
      const feeMinor = Math.ceil(value.amountMinor * value.feeBasisPoints / 10000);
      return { contract: DOMAIN_OPERATION_CONTRACT, federationCode: code, operation: value.operation, currency: value.currency, amountMinor: value.amountMinor, feeBasisPoints: value.feeBasisPoints, feeMinor, totalMinor: value.amountMinor + feeMinor, quoteOnly: true, settlementCreated: false, quoteDigest: recordHash(value) };
    }
    case "F7": {
      const value = input as z.infer<typeof operations.F7>;
      const occurred = Date.parse(value.occurredAt);
      const ageMs = Date.now() - occurred;
      const timeWindowValid = ageMs >= -5 * 60_000 && ageMs <= 30 * 24 * 60 * 60_000;
      return { contract: DOMAIN_OPERATION_CONTRACT, federationCode: code, operation: value.operation, eventId: value.eventId, eventType: value.eventType, locale: value.locale, timeWindowValid, payloadDigest: recordHash(value.payload), accepted: timeWindowValid, persisted: false };
    }
  }
}

export function isFederationCode(value: string): value is FederationCode {
  return (FEDERATION_CODES as readonly string[]).includes(value);
}
