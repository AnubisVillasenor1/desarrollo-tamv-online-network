import { z } from "zod";
import type { TamvIntentDomain } from "../tamv-intent-classifier.ts";
import { MUO_INTENTS, type MuoContext } from "./muo-tamv.ts";

export const intentByDomain = {
  governance: "technical_analysis",
  isabella: "technical_analysis",
  territory: "territorial_service",
  research: "scientific_documentation",
  developers: "technical_analysis",
  community: "commercial_flow",
  guide: "creative_work",
} as const satisfies Record<TamvIntentDomain, MuoContext["intent"]>;

// Both chat routes request a new adjudication with a fresh idempotency key.
// Only accept the direct server response, never a client or model assertion.
const receipt = z.object({
  success: z.literal(true),
  execution: z.literal("NOT_EXECUTED"),
  decision: z.object({
    allowed: z.literal(true),
    disposition: z.literal("ALLOW"),
    phase: z.literal(3),
    reasons: z.array(z.string()).length(0),
    context: z.object({
      federation: z.literal("F1"),
      level: z.literal("L2"),
      sublevel: z.literal("P3"),
      mode: z.literal("online"),
      intent: z.enum(MUO_INTENTS),
    }),
  }),
  audit: z.object({
    eventId: z.string().regex(/^muo-[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/),
    hash: z.string().regex(/^[a-f0-9]{64}$/),
    sequence: z.number().int().positive().safe(),
  }),
});

export async function readIsabellaGate(response: Response, intent: MuoContext["intent"]) {
  if (response.status === 200) {
    const parsed = receipt.safeParse(await response.json().catch(() => null));
    if (parsed.success && parsed.data.decision.context.intent === intent) return parsed.data.audit;
  }
  const status = response.status >= 400 && response.status <= 599 ? response.status : 502;
  return Response.json({ success: false, error: "GOVERNANCE_BLOCKED" }, {
    status, headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
