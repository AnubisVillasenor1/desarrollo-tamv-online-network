import { canonicalJson, sha256Hex } from "../msr/v2/canonical.ts";

export type FederationEventActorType = "system" | "user" | "node";
export interface FederationEventRow {
  sequence: number | string;
  event_id: string;
  event_type: string;
  actor_type: FederationEventActorType;
  actor_id: string;
  payload: Record<string, unknown>;
  payload_sha256: string;
  previous_digest: string;
  event_digest: string;
}

export interface FederationLedgerHead {
  last_sequence: number | string;
  last_digest: string;
}

export function federationEventDigest(input: {
  profileId: string;
  federationCode: string;
  sequence: number;
  previousDigest: string;
  eventId: string;
  eventType: string;
  actorType: FederationEventActorType;
  actorId: string;
  payloadSha256: string;
}): string {
  return sha256Hex([
    "TAMV:FEDERATION-EVENT:V1",
    input.profileId,
    input.federationCode,
    String(input.sequence),
    input.previousDigest,
    input.eventId,
    input.eventType,
    input.actorType,
    input.actorId,
    input.payloadSha256,
  ].join("\n"));
}

export function verifyFederationEventRows(input: {
  profileId: string;
  federationCode: string;
  events: readonly FederationEventRow[];
  head: FederationLedgerHead;
}) {
  let previousDigest = "0".repeat(64);
  let verifiedEvents = 0;
  let failure: { sequence: number; reason: string } | null = null;

  for (let index = 0; index < input.events.length; index += 1) {
    const event = input.events[index];
    const sequence = Number(event.sequence);
    if (!Number.isSafeInteger(sequence) || sequence !== index + 1) {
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
    const expectedDigest = federationEventDigest({
      profileId: input.profileId,
      federationCode: input.federationCode,
      sequence,
      previousDigest,
      eventId: event.event_id,
      eventType: event.event_type,
      actorType: event.actor_type,
      actorId: event.actor_id,
      payloadSha256: payloadDigest,
    });
    if (expectedDigest !== event.event_digest) {
      failure = { sequence, reason: "EVENT_DIGEST_MISMATCH" };
      break;
    }
    previousDigest = event.event_digest;
    verifiedEvents += 1;
  }

  const headSequence = Number(input.head.last_sequence);
  if (!failure && (!Number.isSafeInteger(headSequence) || headSequence !== input.events.length || input.head.last_digest !== previousDigest)) {
    failure = { sequence: input.events.length, reason: "LEDGER_HEAD_MISMATCH" };
  }
  return {
    valid: failure === null,
    verifiedEvents,
    headSequence,
    headDigest: input.head.last_digest,
    failure,
  };
}
