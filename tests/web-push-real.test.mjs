import assert from "node:assert/strict";
import { createDecipheriv, createECDH, generateKeyPairSync, hkdfSync } from "node:crypto";
import test from "node:test";
import { importJWK, jwtVerify } from "jose";
import { dispatchPendingNotificationPush } from "../lib/push/dispatch.ts";
import {
  createVapidJwt,
  encryptPushPayload,
  sendWebPushNotification,
  vapidConfigFromEnv,
} from "../lib/push/web-push.ts";
import { pushGateStatus } from "../lib/push/vapid-gate.ts";

function makeVapidConfig() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = publicKey.export({ format: "jwk" });
  const priv = privateKey.export({ format: "jwk" });
  const uncompressed = Buffer.concat([
    Buffer.from([0x04]),
    Buffer.from(jwk.x, "base64url"),
    Buffer.from(jwk.y, "base64url"),
  ]);
  return {
    publicKey: uncompressed.toString("base64url"),
    privateKey: priv.d.toString("base64url"),
    subject: "mailto:ops@tamv.online",
    jwk: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y },
  };
}

function makeUserAgent() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const uaPublic = ecdh.getPublicKey();
  const authSecret = Buffer.alloc(16, 9);
  return {
    ecdh,
    authSecret,
    subscription: {
      endpoint: "https://push.example.test/send/abc123",
      p256dh: uaPublic.toString("base64url"),
      auth: authSecret.toString("base64url"),
    },
  };
}

function decryptAsUserAgent(agent, body) {
  const salt = body.subarray(0, 16);
  const rs = body.readUInt32BE(16);
  const idLength = body.readUInt8(20);
  const asPublic = body.subarray(21, 21 + idLength);
  const ciphertext = body.subarray(21 + idLength);
  const uaPublic = Buffer.from(agent.subscription.p256dh, "base64url");
  const ecdhSecret = agent.ecdh.computeSecret(asPublic);
  const info = Buffer.concat([Buffer.from("WebPush: info\0", "utf8"), uaPublic, asPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", ecdhSecret, agent.authSecret, info, 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0", "utf8"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0", "utf8"), 12));
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const data = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(tag);
  const record = Buffer.concat([decipher.update(data), decipher.final()]);
  return { payload: record.subarray(0, record.length - 1).toString("utf8"), delimiter: record[record.length - 1], rs, idLength };
}

test("RFC 8291: el cifrado aes128gcm se descifra con la clave del user agent", () => {
  const agent = makeUserAgent();
  const message = JSON.stringify({ title: "Nueva respuesta", body: "Alguien respondió tu tema", url: "/foro/t-1" });
  const { body } = encryptPushPayload({ payload: message, p256dh: agent.subscription.p256dh, auth: agent.subscription.auth });
  const decrypted = decryptAsUserAgent(agent, body);
  assert.equal(decrypted.payload, message);
  assert.equal(decrypted.delimiter, 0x02);
  assert.equal(decrypted.idLength, 65);
  assert.equal(decrypted.rs, 4096);

  const otherAgent = makeUserAgent();
  assert.throws(() => decryptAsUserAgent(otherAgent, body));
  assert.throws(() => encryptPushPayload({ payload: "x", p256dh: "AAAA", auth: agent.subscription.auth }));
});

test("VAPID JWT usa ES256, audience del endpoint y subject del operador", async () => {
  const config = makeVapidConfig();
  const issuedAt = new Date("2026-12-27T00:00:00Z");
  const jwt = await createVapidJwt({ endpoint: "https://push.example.test/send/abc", config, now: issuedAt });
  const key = await importJWK(config.jwk, "ES256");
  const { payload, protectedHeader } = await jwtVerify(jwt, key, { audience: "https://push.example.test", currentDate: issuedAt });
  assert.equal(protectedHeader.alg, "ES256");
  assert.equal(payload.sub, config.subject);
  assert.equal(payload.aud, "https://push.example.test");
  assert.ok(payload.exp - payload.iat <= 24 * 3600);

  await assert.rejects(() => createVapidJwt({ endpoint: "https://x.test/a", config: { ...config, privateKey: "corto" } }), /VAPID_CONFIG_INVALID/);
  assert.equal(pushGateStatus(config).ready, true);
  assert.equal(pushGateStatus(vapidConfigFromEnv({})).ready, false);
});

test("sendWebPushNotification envía cabeceras VAPID y traduce estados del servicio", async () => {
  const config = makeVapidConfig();
  const agent = makeUserAgent();
  let captured;
  const okFetch = async (url, init) => {
    captured = { url, init };
    return new Response(null, { status: 201 });
  };
  const ok = await sendWebPushNotification(agent.subscription, '{"title":"hola"}', { config, fetchImpl: okFetch });
  assert.equal(ok.ok, true);
  assert.equal(captured.url, agent.subscription.endpoint);
  assert.match(captured.init.headers.authorization, /^vapid t=[^,]+, k=/);
  assert.equal(captured.init.headers["content-encoding"], "aes128gcm");
  assert.equal(captured.init.headers.ttl, "86400");
  const decrypted = decryptAsUserAgent(agent, Buffer.from(captured.init.body));
  assert.equal(decrypted.payload, '{"title":"hola"}');

  const gone = await sendWebPushNotification(agent.subscription, "x", {
    config,
    fetchImpl: async () => new Response(null, { status: 410 }),
  });
  assert.equal(gone.ok, false);
  assert.equal(gone.gone, true);

  const retry = await sendWebPushNotification(agent.subscription, "x", {
    config,
    fetchImpl: async () => new Response(null, { status: 503 }),
  });
  assert.equal(retry.retryable, true);

  const offline = await sendWebPushNotification(agent.subscription, "x", {
    config,
    fetchImpl: async () => {
      throw new Error("ECONNRESET");
    },
  });
  assert.equal(offline.retryable, true);

  const unconfigured = await sendWebPushNotification(agent.subscription, "x", { config: {}, fetchImpl: okFetch });
  assert.equal(unconfigured.ok, false);
  assert.match(unconfigured.error, /VAPID_CONFIG_INVALID/);
});

function fakePushDb(claimedRows, subscriptions) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (/count\(\*\)::int AS queued/.test(sql)) return { rows: [{ queued: 4 }], rowCount: 1 };
      if (/SET push_status = 'sending'/.test(sql)) return { rows: claimedRows, rowCount: claimedRows.length };
      if (/FROM public\.web_push_subscriptions/.test(sql)) return { rows: subscriptions, rowCount: subscriptions.length };
      return { rows: [], rowCount: 1 };
    },
  };
}

const pushRow = (overrides = {}) => ({
  id: "notif-1",
  type: "reply",
  title: "Nueva respuesta",
  body: "Hay una respuesta nueva en tu tema.",
  topicId: "topic-1",
  recipientUserId: "user-1",
  push_enabled: true,
  push_reply: true,
  push_accepted: true,
  push_moderation: true,
  push_report_resolved: true,
  ...overrides,
});

test("despachador push: sin VAPID no reclama y declara la cola", async () => {
  const db = fakePushDb([], []);
  const result = await dispatchPendingNotificationPush(db, { env: {} });
  assert.equal(result.configured, false);
  assert.equal(result.queued, 4);
  assert.equal(result.claimed, 0);
  assert.equal(db.calls.length, 1);
  assert.doesNotMatch(db.calls[0].sql, /UPDATE/);
});

test("despachador push: envía, desactiva suscripciones expiradas y respeta opt-out", async () => {
  const config = makeVapidConfig();
  const agent = makeUserAgent();
  const subscription = { id: "sub-1", ...agent.subscription };

  const db = fakePushDb([pushRow()], [subscription]);
  const result = await dispatchPendingNotificationPush(db, {
    config,
    fetcher: async () => new Response(null, { status: 201 }),
  });
  assert.equal(result.configured, true);
  assert.equal(result.claimed, 1);
  assert.equal(result.sent, 1);
  assert.ok(db.calls.some((call) => /SET push_status = 'sent'/.test(call.sql)));
  assert.ok(db.calls.some((call) => /last_success_at = now\(\)/.test(call.sql)));
  assert.match(db.calls[0].sql, /FOR UPDATE SKIP LOCKED/);
  assert.match(db.calls[0].sql, /push_attempts < \$2/);

  const goneDb = fakePushDb([pushRow()], [subscription]);
  const goneResult = await dispatchPendingNotificationPush(goneDb, {
    config,
    fetcher: async () => new Response(null, { status: 410 }),
  });
  assert.equal(goneResult.gone, 1);
  assert.equal(goneResult.sent, 0);
  assert.ok(goneDb.calls.some((call) => /disabled_at = now\(\)/.test(call.sql)));
  assert.ok(goneDb.calls.some((call) => /push_status = 'skipped_gone'/.test(call.sql)));

  const optOutDb = fakePushDb([pushRow({ push_enabled: false })], [subscription]);
  const optOutResult = await dispatchPendingNotificationPush(optOutDb, { config, fetcher: async () => new Response(null, { status: 201 }) });
  assert.equal(optOutResult.skippedOptOut, 1);
  assert.equal(optOutResult.sent, 0);

  const noSubsDb = fakePushDb([pushRow()], []);
  const noSubsResult = await dispatchPendingNotificationPush(noSubsDb, { config, fetcher: async () => new Response(null, { status: 201 }) });
  assert.equal(noSubsResult.skippedNoSubscription, 1);

  const failDb = fakePushDb([pushRow()], [subscription]);
  const failResult = await dispatchPendingNotificationPush(failDb, {
    config,
    fetcher: async () => new Response(null, { status: 500 }),
  });
  assert.equal(failResult.failed, 1);
  assert.ok(failDb.calls.some((call) => /push_status = 'failed'/.test(call.sql)));
});
