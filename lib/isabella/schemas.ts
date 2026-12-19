// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { z } from "zod";

const HEX64 = /^[0-9a-f]{64}$/;

export const OperationSchema = z.enum(["INFERENCE", "RETRAINING", "ROLLBACK", "PROMOTE_PRODUCTION", "AIBOM_REGISTER"]);

export const AssertionSchema = z.object({
  actorId: z.string().min(1).max(128),
  audience: z.string().min(1).max(128),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  nonce: z.string().min(16).max(128),
  keyId: z.string().regex(HEX64),
  signature: z.string().length(88),
}).strict();

export const InferenceRequestSchema = z.object({
  modelId: z.string().uuid(),
  prompt: z.string().min(1).max(8192),
  assertion: AssertionSchema,
}).strict();

export const SignedAibomSchema = z.object({
  document: z.record(z.string(), z.unknown()),
  canonicalSha256: z.string().regex(HEX64),
  signature: z.string().length(88),
  signerKeyId: z.string().regex(HEX64),
  algorithm: z.literal("Ed25519"),
}).strict();

export const AibomRegisterSchema = z.object({
  modelId: z.string().uuid(),
  signedAibom: SignedAibomSchema,
  assertion: AssertionSchema,
}).strict();

const Series = z.object({
  scalars: z.array(z.number().finite()).min(2).max(50_000),
  embeddings: z.array(z.array(z.number().finite()).min(1).max(4096)).min(2).max(500).optional(),
}).strict();

export const DriftRequestSchema = z.object({
  modelId: z.string().uuid(),
  reference: Series,
  production: Series,
  assertion: AssertionSchema,
}).strict();

export const HeartbeatSchema = z.object({
  federation: z.enum(["F1", "F2", "F3", "F4", "F5", "F6", "F7"]),
  nodeId: z.string().min(1).max(128),
  seq: z.number().int().min(0),
  timestamp: z.string().datetime(),
  nonce: z.string().min(16).max(128),
  signature: z.string().length(88),
}).strict();

export const GrantsSchema = z.array(z.object({
  actorId: z.string().min(1),
  operation: OperationSchema,
  modelId: z.string().min(1),
  expiresAt: z.string().datetime().nullable(),
}).strict());

export const RetrainPayloadSchema = z.object({
  modelId: z.string().uuid(),
  newVersion: z.string().min(1).max(64),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const RollbackPayloadSchema = z.object({
  fromModelId: z.string().uuid(),
  toModelId: z.string().uuid(),
  reason: z.string().min(1).max(500),
});

export const EvaluatePayloadSchema = z.object({
  modelId: z.string().uuid(),
  config: z.record(z.string(), z.unknown()).default({}),
});
