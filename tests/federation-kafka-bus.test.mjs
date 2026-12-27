import assert from "node:assert/strict";
import test from "node:test";

import {
  buildKafkaEnvelope,
  federationTopic,
  kafkaBridgeStatus,
  publishFederationEvents,
  readKafkaConfig,
} from "../lib/federation/kafka-bus.ts";

const event = {
  sequence: 1,
  event_id: "evt-001",
  event_type: "domain.evaluate",
  actor_type: "system",
  actor_id: "f1",
  payload: { ok: true },
  payload_sha256: "a".repeat(64),
  previous_digest: "0".repeat(64),
  event_digest: "b".repeat(64),
};

test("sin KAFKA_REST_URL el bus falla cerrado y no simula entrega", async () => {
  const result = await publishFederationEvents({
    env: {}, profileId: "tamv", federationCode: "F1", events: [event],
    fetchFn: async () => { throw new Error("no debe llamar a la red"); },
  });
  assert.equal(result.configured, false);
  assert.equal(result.published.length, 0);
  assert.equal(result.failed[0].reason, "KAFKA_NOT_CONFIGURED");
  assert.equal(kafkaBridgeStatus({}).configured, false);
});

test("rechaza HTTP remoto sin TLS y acepta HTTPS", () => {
  assert.equal(readKafkaConfig({ KAFKA_REST_URL: "http://kafka.example.com:8082" }), null);
  const config = readKafkaConfig({
    KAFKA_REST_URL: "https://kafka.example.com:443/", KAFKA_API_KEY: "k", KAFKA_API_SECRET: "s",
  });
  assert.equal(config.restUrl, "https://kafka.example.com:443");
  assert.equal(config.topicPrefix, "tamv.federation");
  assert.equal(federationTopic(config.topicPrefix, "F3"), "tamv.federation.f3.events");
});

test("publica con REST Proxy v2, clave estable, autenticación básica y offset confirmado", async () => {
  const calls = [];
  const result = await publishFederationEvents({
    env: { KAFKA_REST_URL: "https://kafka.example.com", KAFKA_API_KEY: "key", KAFKA_API_SECRET: "secret", NODE_ENV: "production" },
    profileId: "tamv", federationCode: "F5", events: [event],
    fetchFn: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200, text: async () => JSON.stringify({ offsets: [{ offset: 9 }] }) };
    },
  });
  assert.equal(result.configured, true);
  assert.deepEqual(result.published, [{ eventId: "evt-001", topic: "tamv.federation.f5.events", offset: 9 }]);
  assert.equal(calls[0].url, "https://kafka.example.com/topics/tamv.federation.f5.events/records");
  assert.equal(calls[0].init.headers.Authorization, "Basic " + Buffer.from("key:secret").toString("base64"));
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.records[0].key, "tamv:F5:evt-001");
  assert.equal(body.records[0].value.envelopeSha256, buildKafkaEnvelope({
    profileId: "tamv", federationCode: "F5", topic: "tamv.federation.f5.events", event,
  }).envelopeSha256);
});

test("un fallo permanente se envía a la cola de descarte y se reporta", async () => {
  const urls = [];
  const result = await publishFederationEvents({
    env: { KAFKA_REST_URL: "https://kafka.example.com" }, profileId: "tamv", federationCode: "F2", events: [event],
    fetchFn: async (url) => {
      urls.push(url);
      if (url.includes(".dlq")) return { ok: true, status: 200, text: async () => "{\"offsets\":[]}" };
      return { ok: false, status: 422, text: async () => "registro inválido" };
    },
  });
  assert.equal(result.published.length, 0);
  assert.equal(result.failed[0].permanent, true);
  assert.equal(urls.length, 2);
  assert.match(urls[1], /tamv\.federation\.dlq\/records/);
});

test("una respuesta sin offset no cuenta como publicada", async () => {
  const result = await publishFederationEvents({
    env: { KAFKA_REST_URL: "https://kafka.example.com" }, profileId: "tamv", federationCode: "F2", events: [event],
    fetchFn: async () => ({ ok: true, status: 200, text: async () => "{}" }),
  });
  assert.equal(result.published.length, 0);
  assert.equal(result.failed[0].reason, "KAFKA_WITHOUT_OFFSET_CONFIRMATION");
});
