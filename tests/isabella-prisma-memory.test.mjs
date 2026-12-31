import assert from "node:assert/strict";
import test from "node:test";

import {
  isPrismaConfigured,
  parsePrismaTimeoutMs,
  probePrismaReadiness,
  recordMemoryEvent,
  resolvePrismaDatabaseUrl,
} from "../lib/isabella/memory/prisma-store.ts";

function fakePrisma({ fail = false } = {}) {
  const events = [];
  return {
    events,
    factory: (url) => ({
      url,
      isabellaMemoryEvent: {
        async create(args) {
          if (fail) throw new Error("db down");
          events.push(args.data);
          return args.data;
        },
        async count() {
          if (fail) throw new Error("db down");
          return 0;
        },
      },
    }),
  };
}

test("prisma: resolucion de URL, placeholders y timeout", () => {
  assert.equal(resolvePrismaDatabaseUrl({}), null);
  assert.equal(resolvePrismaDatabaseUrl({ DATABASE_URL: "replace-with-your-db" }), null);
  assert.equal(resolvePrismaDatabaseUrl({ DATABASE_URL: "mysql://x" }), null);
  assert.equal(resolvePrismaDatabaseUrl({ DATABASE_URL: "postgres://u:p@host/db" }), "postgres://u:p@host/db");
  assert.equal(resolvePrismaDatabaseUrl({ PRISMA_DATABASE_URL: "postgresql://a/b", DATABASE_URL: "postgres://c/d" }), "postgresql://a/b");
  assert.equal(resolvePrismaDatabaseUrl({ DATABASE_URL: "postgres://u:p@host/db", TAMV_ISABELLA_MEMORY_ENABLED: "false" }), null);
  assert.equal(isPrismaConfigured({ DATABASE_URL: "postgres://u:p@host/db" }), true);
  assert.equal(parsePrismaTimeoutMs({ TAMV_PRISMA_AUDIT_TIMEOUT_MS: "1500" }), 1500);
  assert.equal(parsePrismaTimeoutMs({ TAMV_PRISMA_AUDIT_TIMEOUT_MS: "50" }), 2000);
});

test("prisma: registra solo digests y metadatos redactados, nunca el texto crudo", async () => {
  const fake = fakePrisma();
  const res = await recordMemoryEvent({
    userId: "user-1",
    requestId: "req-1",
    source: "isabella-chat",
    provider: "mem0",
    status: "ok",
    userMessage: "mi correo es ana@example.com y uso Bearer " + "A".repeat(30),
    assistantReply: "Respuesta con token ghp_" + "b".repeat(36),
    model: "provider/model",
    memoriesUsed: 2,
    latencyMs: 123.9,
    metadata: { note: "contactar a ana@example.com", count: 3, flag: true, bad: { nested: 1 }, "bad-key": "x" },
  }, { env: { DATABASE_URL: "postgres://u:p@host/db" }, clientFactory: fake.factory, timeoutMs: 200 });
  assert.equal(res.status, "ok");
  assert.equal(res.stored, true);
  assert.equal(fake.events.length, 1);
  const data = fake.events[0];
  assert.match(data.id, /^[0-9a-f-]{36}$/);
  assert.equal(data.userId, "user-1");
  assert.equal(data.requestId, "req-1");
  assert.equal(data.source, "isabella-chat");
  assert.equal(data.provider, "mem0");
  assert.equal(data.status, "ok");
  assert.equal(data.memoriesUsed, 2);
  assert.equal(data.latencyMs, 123);
  assert.match(data.userDigest, /^[0-9a-f]{64}$/);
  assert.match(data.replyDigest, /^[0-9a-f]{64}$/);
  const serialized = JSON.stringify(data);
  assert.ok(!serialized.includes("ana@example.com"));
  assert.ok(!serialized.includes("AAAA"));
  assert.ok(!serialized.includes("ghp_"));
  assert.ok(!serialized.includes("mi correo es"));
  assert.ok(!serialized.includes("Respuesta con"));
  assert.deepEqual(data.metadata, { note: "contactar a [CORREO REDACTADO]", count: 3, flag: true, model: "provider/model" });
});

test("prisma: sin URL o con fallo/tiempo agotado degrada sin lanzar", async () => {
  const base = {
    userId: "u", requestId: "r", source: "assistant", provider: "mongodb", status: "ok",
  };
  const notConfigured = await recordMemoryEvent(base, { env: {} });
  assert.equal(notConfigured.status, "not_configured");
  assert.equal(notConfigured.stored, false);

  const down = await recordMemoryEvent(base, {
    env: { DATABASE_URL: "postgres://u:p@host/db" }, clientFactory: fakePrisma({ fail: true }).factory, timeoutMs: 200,
  });
  assert.equal(down.status, "unavailable");
  assert.equal(down.stored, false);

  const hung = await recordMemoryEvent(base, {
    env: { DATABASE_URL: "postgres://u:p@host/db" },
    clientFactory: () => ({ isabellaMemoryEvent: { create: () => new Promise(() => {}) } }),
    timeoutMs: 15,
  });
  assert.equal(hung.status, "timeout");
  assert.equal(hung.stored, false);

  const invalid = await recordMemoryEvent({ ...base, userId: "  " }, {
    env: { DATABASE_URL: "postgres://u:p@host/db" }, clientFactory: fakePrisma().factory,
  });
  assert.equal(invalid.status, "unavailable");
});

test("prisma: readiness usa count y falla cerrado", async () => {
  assert.equal(await probePrismaReadiness({ env: {} }), false);
  assert.equal(await probePrismaReadiness({
    env: { DATABASE_URL: "postgres://u:p@host/db" }, clientFactory: fakePrisma().factory, timeoutMs: 200,
  }), true);
  assert.equal(await probePrismaReadiness({
    env: { DATABASE_URL: "postgres://u:p@host/db" }, clientFactory: fakePrisma({ fail: true }).factory, timeoutMs: 200,
  }), false);
  assert.equal(await probePrismaReadiness({
    env: { DATABASE_URL: "postgres://u:p@host/db" },
    clientFactory: () => ({ isabellaMemoryEvent: { create: async () => ({}) } }),
  }), false);
});
