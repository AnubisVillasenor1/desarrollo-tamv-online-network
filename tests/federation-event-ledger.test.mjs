import test from "node:test";
import assert from "node:assert/strict";
import { canonicalJson, sha256Hex } from "../lib/msr/v2/canonical.ts";
import { federationEventDigest, verifyFederationEventRows } from "../lib/federation/event-ledger.ts";

const profileId = "tamv-hepta-operational-v2";
const federationCode = "F4";
const genesis = "0".repeat(64);

function fixture() {
  const events = [];
  let previousDigest = genesis;
  for (let sequence = 1; sequence <= 2; sequence += 1) {
    const payload = { sequence, operation: sequence === 1 ? "knowledge.digest" : "knowledge.lookup", rawPayloadStored: false };
    const payloadSha256 = sha256Hex(canonicalJson(payload));
    const event = {
      sequence,
      event_id: sequence === 1 ? "00000000-0000-4000-8000-000000000001" : "00000000-0000-4000-8000-000000000002",
      event_type: "domain.operation.completed",
      actor_type: "user",
      actor_id: "user:test",
      payload,
      payload_sha256: payloadSha256,
      previous_digest: previousDigest,
      event_digest: "",
    };
    event.event_digest = federationEventDigest({
      profileId, federationCode, sequence, previousDigest, eventId: event.event_id,
      eventType: event.event_type, actorType: event.actor_type, actorId: event.actor_id,
      payloadSha256,
    });
    events.push(event);
    previousDigest = event.event_digest;
  }
  return { events, head: { last_sequence: 2, last_digest: previousDigest } };
}

test("verifica cadena íntegra con secuencias, hashes de payload y cabeza", () => {
  const { events, head } = fixture();
  const result = verifyFederationEventRows({ profileId, federationCode, events, head });
  assert.equal(result.valid, true);
  assert.equal(result.verifiedEvents, 2);
  assert.equal(result.failure, null);
});

test("detecta alteración de payload aunque la cabeza original permanezca", () => {
  const { events, head } = fixture();
  events[0].payload.operation = "tampered";
  const result = verifyFederationEventRows({ profileId, federationCode, events, head });
  assert.equal(result.valid, false);
  assert.equal(result.failure.reason, "PAYLOAD_DIGEST_MISMATCH");
  assert.equal(result.verifiedEvents, 0);
});

test("detecta saltos de secuencia y enlaces previos manipulados", () => {
  const first = fixture();
  first.events[1].sequence = 4;
  assert.equal(verifyFederationEventRows({ profileId, federationCode, ...first }).failure.reason, "SEQUENCE_GAP");
  const second = fixture();
  second.events[1].previous_digest = genesis;
  assert.equal(verifyFederationEventRows({ profileId, federationCode, ...second }).failure.reason, "PREVIOUS_DIGEST_MISMATCH");
});

test("detecta cabeza divergente incluso si los eventos son válidos", () => {
  const { events, head } = fixture();
  head.last_digest = genesis;
  const result = verifyFederationEventRows({ profileId, federationCode, events, head });
  assert.equal(result.valid, false);
  assert.equal(result.failure.reason, "LEDGER_HEAD_MISMATCH");
  assert.equal(result.verifiedEvents, 2);
});
