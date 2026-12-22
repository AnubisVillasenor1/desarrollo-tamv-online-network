import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { recordFederatedVote } from "@/lib/msr/v2/federation-runtime";
import { FEDERATION_NO_STORE, federationProblem, federationRuntimeError, readFederationWriteBody } from "@/lib/msr/v2/federation-http";

import { enforcePublicRateLimit } from "@/lib/rate-limit/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const hash = z.string().regex(/^[a-f0-9]{64}$/u);
const bodySchema = z.object({
  v: z.literal(2),
  federation: z.number().int().min(1).max(7),
  epoch: z.number().int().nonnegative().safe(),
  lane: z.enum(["strong_k1", "eventual_kn"]),
  slot: z.number().int().min(0).max(32767),
  parent: z.union([z.literal("genesis"), hash]),
  child: hash,
  hlc: z.object({
    p: z.number().int().nonnegative().safe(),
    l: z.number().int().nonnegative().safe(),
    node: z.string().min(1).max(128),
  }).strict(),
}).strict();
const requestSchema = z.object({
  body: bodySchema,
  signature: z.object({
    validator: z.string().min(1).max(128),
    alg: z.literal("ed25519"),
    sig: z.string().regex(/^[a-f0-9]{128}$/u),
  }).strict(),
}).strict();

export async function POST(request: Request): Promise<Response> {
  const limited = await enforcePublicRateLimit(request, { scope: "v2-msr-federation-votes-post", limit: 30, windowMs: 60_000 });
  if (limited) return limited;
  const input = await readFederationWriteBody(request, "msr-f-vote-write");
  if (input instanceof Response) return input;
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return federationProblem(422, "MSR_F_VOTE_SCHEMA_INVALID", "El voto no cumple el esquema MSR-F v2.");
  try {
    const result = await recordFederatedVote(pool, parsed.data);
    return NextResponse.json({ success: true, data: result }, {
      status: result.status === "inserted" ? 201 : 200,
      headers: { ...FEDERATION_NO_STORE, "Idempotent-Replay": String(result.status === "duplicate") },
    });
  } catch (error) {
    return federationRuntimeError(error);
  }
}
