import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  addUserMemories,
  isMem0Configured,
  memoriesToContextItem,
  parseMem0TimeoutMs,
  resolveMem0Config,
  sanitizeMemoryText,
  searchUserMemories,
} from "../lib/isabella/memory/mem0.ts";
import {
  archiveMemoryTurn,
  findRecentTurns,
  isMongoConfigured,
  parseMongoTimeoutMs,
  probeMongoReadiness,
  recentTurnsToMemories,
  resolveMongoConfig,
} from "../lib/isabella/memory/mongo-store.ts";

const fakeMem0 = (overrides = {}) => {
  const calls = [];
  const client = {
    async search(query, options) {
      calls.push({ op: "search", query, options });
      return { results: overrides.searchResults ?? [] };
    },
    async add(messages, options) {
      calls.push({ op: "add", messages, options });
      if (overrides.addError) throw new Error("down");
      return { event_id: "evt-1" };
    },
    ...overrides.client,
  };
  return { calls, factory: async (config) => { calls.push({ op: "factory", config }); return client; } };
};

test("mem0: sin clave o con placeholder queda not_configured y no llama al cliente", async () => {
  assert.equal(resolveMem0Config({}), null);
  assert.equal(resolveMem0Config({ MEM0_API_KEY: "replace-with-your-key" }), null);
  assert.equal(resolveMem0Config({ MEM0_API_KEY: "short" }), null);
  assert.equal(resolveMem0Config({ MEM0_API_KEY: "m0-real-key-123456" })?.apiKey, "m0-real-key-123456");
  assert.equal(resolveMem0Config({ MEM0_API_KEY: "m0-real-key-123456", MEM0_BASE_URL: "http://insecure.example" })?.host, undefined);
  assert.equal(resolveMem0Config({ MEM0_API_KEY: "m0-real-key-123456", MEM0_BASE_URL: "https://mem0.example/v1" })?.host, "https://mem0.example");
  assert.equal(resolveMem0Config({ MEM0_API_KEY: "m0-real-key-123456", TAMV_ISABELLA_MEMORY_ENABLED: "false" }), null);
  assert.equal(isMem0Configured({ MEM0_API_KEY: "m0-real-key-123456" }), true);

  let called = 0;
  const r = await searchUserMemories("user-1", "hola", {
    env: {}, clientFactory: async () => { called += 1; throw new Error("no"); },
  });
  assert.equal(r.status, "not_configured");
  assert.equal(r.memories.length, 0);
  assert.equal(called, 0);
  assert.equal(parseMem0TimeoutMs({ TAMV_MEM0_TIMEOUT_MS: "2000" }), 2000);
  assert.equal(parseMem0TimeoutMs({ TAMV_MEM0_TIMEOUT_MS: "20" }), 3500);
});

test("mem0: search filtra por user_id, redacta correos/secretos, deduplica y limita a 5", async () => {
  const longSecret = "Bearer " + "A".repeat(30);
  const fake = fakeMem0({
    searchResults: [
      { memory: "Prefiere respuestas breves" },
      { memory: "Contacto ana@example.com " + longSecret },
      { data: { memory: "prefiere respuestas breves" } },
      { memory: "Vive en Ciudad de Mexico" },
      { memory: "Proyecto TAMV" },
      { memory: "Extra 1" },
      { memory: "Extra 2" },
      { memory: "" },
      { memory: 42 },
    ],
  });
  const r = await searchUserMemories("user-1", "que sabes de mi?", {
    env: { MEM0_API_KEY: "m0-real-key-123456" }, clientFactory: fake.factory, timeoutMs: 200,
  });
  assert.equal(r.status, "ok");
  assert.equal(r.count, 5);
  assert.equal(r.memories[0], "Prefiere respuestas breves");
  assert.match(r.memories[1], /Contacto \[CORREO REDACTADO\] \[REDACTADO:token Bearer\]/);
  assert.ok(!r.memories.join("\n").includes("ana@example.com"));
  assert.ok(!r.memories.join("\n").includes("AAAA"));
  assert.equal(fake.calls[0].op, "factory");
  assert.deepEqual(fake.calls[0].config, { apiKey: "m0-real-key-123456" });
  assert.equal(fake.calls[1].op, "search");
  assert.deepEqual(fake.calls[1].options, { filters: { user_id: "user-1" }, topK: 5 });
  assert.equal(fake.calls[1].query, "que sabes de mi?");
});

test("mem0: search degrada a timeout/unavailable sin lanzar", async () => {
  const never = { search: () => new Promise(() => {}), add: async () => ({}) };
  const timed = await searchUserMemories("user-1", "hola", {
    config: { apiKey: "m0-real-key-123456" }, clientFactory: async () => never, timeoutMs: 15,
  });
  assert.equal(timed.status, "timeout");
  assert.equal(timed.count, 0);

  const broken = await searchUserMemories("user-1", "hola", {
    config: { apiKey: "m0-real-key-123456" },
    clientFactory: async () => ({ search: async () => { throw new Error("500"); }, add: async () => ({}) }),
  });
  assert.equal(broken.status, "unavailable");
  const badFactory = await searchUserMemories("user-1", "hola", {
    config: { apiKey: "m0-real-key-123456" },
    clientFactory: async () => { throw new Error("init"); },
  });
  assert.equal(badFactory.status, "unavailable");
});

test("mem0: addUserMemories redacta antes de enviar, usa infer y metadata", async () => {
  const fake = fakeMem0();
  const r = await addUserMemories("user-1", "mi correo es ana@example.com", "Gracias, lo guardo", {
    env: { MEM0_API_KEY: "m0-real-key-123456" },
    clientFactory: fake.factory,
    metadata: { requestId: "req-1" },
  });
  assert.deepEqual(r, { status: "ok", stored: true, latencyMs: r.latencyMs });
  const add = fake.calls.find((c) => c.op === "add");
  assert.equal(add.messages[0].role, "user");
  assert.equal(add.messages[0].content, "mi correo es [CORREO REDACTADO]");
  assert.equal(add.messages[1].content, "Gracias, lo guardo");
  assert.equal(add.options.userId, "user-1");
  assert.equal(add.options.infer, true);
  assert.deepEqual(add.options.metadata, { app: "tamv-online-network", source: "isabella", requestId: "req-1" });

  const notConfigured = await addUserMemories("user-1", "hola", "respuesta", { env: {} });
  assert.equal(notConfigured.status, "not_configured");
  assert.equal(notConfigured.stored, false);
  const failing = await addUserMemories("user-1", "hola", "respuesta", {
    config: { apiKey: "m0-real-key-123456" }, clientFactory: fakeMem0({ addError: true }).factory,
  });
  assert.equal(failing.status, "unavailable");
  assert.equal(failing.stored, false);
});

test("mem0: sanitizacion descarta claves PEM y memoriesToContextItem respeta limites", () => {
  assert.equal(sanitizeMemoryText("-----BEGIN RSA PRIVATE KEY-----\nabc\n-----END RSA PRIVATE KEY-----"), null);
  assert.equal(sanitizeMemoryText("   "), null);
  assert.equal(sanitizeMemoryText(123), null);
  const long = sanitizeMemoryText("x".repeat(2000));
  assert.equal(long.length, 1500);
  const item = memoriesToContextItem(["Primero", "Segundo con ana@example.com", "", "Cuarto", "Quinto", "Sexto", "Septimo"]);
  assert.match(item.title, /Memoria del usuario/);
  assert.match(item.text, /^Recuerdos previos/);
  assert.ok(item.text.includes("1. Primero") && item.text.includes("3. Cuarto") && item.text.includes("5. Sexto"));
  assert.ok(!item.text.includes("Septimo"));
  assert.ok(!item.text.includes("ana@example.com"));
  assert.equal(memoriesToContextItem([]), null);
});

function fakeMongo({ docs = [], insertError = false, findError = false, pingError = false } = {}) {
  const calls = { inserts: [], find: [], command: [] };
  const cursor = {
    sort(sort) { calls.find.push({ sort }); return cursor; },
    limit(n) { calls.find.push({ limit: n }); return cursor; },
    async toArray() { if (findError) throw new Error("down"); return docs; },
  };
  const db = {
    collection(name) {
      calls.find.push({ collection: name });
      return {
        async insertOne(doc) { if (insertError) throw new Error("down"); calls.inserts.push(doc); return { acknowledged: true }; },
        find(filter, options) { calls.find.push({ filter, options }); return cursor; },
      };
    },
    async command(cmd) { calls.command.push(cmd); if (pingError) throw new Error("down"); return { ok: 1 }; },
  };
  return { calls, factory: async (config) => { calls.config = config; return db; } };
}

test("mongo: configuracion, placeholders y nombres de base validos", () => {
  assert.equal(resolveMongoConfig({}), null);
  assert.equal(resolveMongoConfig({ MONGODB_URI: "replace-with-your-uri" }), null);
  assert.equal(resolveMongoConfig({ MONGODB_URI: "http://example.com" }), null);
  assert.deepEqual(resolveMongoConfig({ MONGODB_URI: "mongodb+srv://user:pass@cluster.example/db" }), {
    uri: "mongodb+srv://user:pass@cluster.example/db", dbName: "tamv",
  });
  assert.deepEqual(resolveMongoConfig({ MONGODB_URI: "mongodb://localhost:27017", MONGODB_DB_NAME: "tamv_prod" }), {
    uri: "mongodb://localhost:27017", dbName: "tamv_prod",
  });
  assert.equal(resolveMongoConfig({ MONGODB_URI: "mongodb://localhost:27017", MONGODB_DB_NAME: "bad name!" })?.dbName, "tamv");
  assert.equal(isMongoConfigured({ MONGODB_URI: "mongodb://localhost" }), true);
  assert.equal(isMongoConfigured({ MONGODB_URI: "mongodb://localhost", TAMV_ISABELLA_MEMORY_ENABLED: "false" }), false);
  assert.equal(parseMongoTimeoutMs({ TAMV_MONGO_TIMEOUT_MS: "1200" }), 1200);
  assert.equal(parseMongoTimeoutMs({ TAMV_MONGO_TIMEOUT_MS: "99999" }), 3000);
});

test("mongo: archiva turnos redactados y degrada sin lanzar", async () => {
  const fake = fakeMongo();
  const createdAt = new Date("2026-12-31T12:00:00.000Z");
  const res = await archiveMemoryTurn({
    userId: "user-1", requestId: "req-1", source: "isabella-chat",
    userMessage: "correo ana@example.com", assistantReply: "Recibido", model: "provider/model",
    memoriesUsed: 2, createdAt,
  }, { config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fake.factory, timeoutMs: 200 });
  assert.equal(res.status, "ok");
  assert.equal(res.stored, true);
  assert.equal(fake.calls.inserts.length, 1);
  const doc = fake.calls.inserts[0];
  assert.equal(doc.userId, "user-1");
  assert.equal(doc.requestId, "req-1");
  assert.equal(doc.source, "isabella-chat");
  assert.equal(doc.userMessage, "correo [CORREO REDACTADO]");
  assert.equal(doc.assistantReply, "Recibido");
  assert.equal(doc.model, "provider/model");
  assert.equal(doc.memoriesUsed, 2);
  assert.equal(doc.createdAt, createdAt);

  const notConfigured = await archiveMemoryTurn({
    userId: "u", requestId: "r", source: "assistant", userMessage: "a", assistantReply: "b",
  }, { config: null });
  assert.equal(notConfigured.status, "not_configured");

  const down = await archiveMemoryTurn({
    userId: "u", requestId: "r", source: "assistant", userMessage: "a", assistantReply: "b",
  }, { config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fakeMongo({ insertError: true }).factory });
  assert.equal(down.status, "unavailable");
  assert.equal(down.stored, false);

  const timed = await archiveMemoryTurn({
    userId: "u", requestId: "r", source: "assistant", userMessage: "a", assistantReply: "b",
  }, {
    config: { uri: "mongodb://localhost", dbName: "tamv" },
    dbFactory: () => new Promise(() => {}), timeoutMs: 15,
  });
  assert.equal(timed.status, "timeout");
});

test("mongo: findRecentTurns ordena/limita y recentTurnsToMemories reconstruye cronologia", async () => {
  const fake = fakeMongo({
    docs: [
      { userMessage: "Pregunta 2 con ana@example.com", assistantReply: "Respuesta 2", createdAt: new Date("2026-12-31T12:02:00.000Z") },
      { userMessage: "Pregunta 1", assistantReply: "Respuesta 1", createdAt: "2026-12-31T12:01:00.000Z" },
      { userMessage: "", assistantReply: "invalido" },
    ],
  });
  const res = await findRecentTurns("user-1", 3, {
    config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fake.factory, timeoutMs: 200,
  });
  assert.equal(res.status, "ok");
  assert.equal(res.turns.length, 2);
  assert.deepEqual(res.turns[0], {
    userMessage: "Pregunta 2 con [CORREO REDACTADO]", assistantReply: "Respuesta 2",
    createdAt: "2026-12-31T12:02:00.000Z",
  });
  assert.equal(res.turns[1].createdAt, "2026-12-31T12:01:00.000Z");
  assert.deepEqual(fake.calls.find.find((c) => c.filter)?.filter, { userId: "user-1" });
  assert.deepEqual(fake.calls.find.find((c) => c.sort)?.sort, { createdAt: -1 });
  assert.equal(fake.calls.find.find((c) => c.limit)?.limit, 3);

  const memories = recentTurnsToMemories(res.turns);
  assert.equal(memories.length, 2);
  assert.match(memories[0], /^El usuario dijo: Pregunta 1 \| Isabella respond/i);
  assert.match(memories[1], /Pregunta 2 con \[CORREO REDACTADO\]/);

  const limited = await findRecentTurns("user-1", 99, {
    config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fakeMongo().factory,
  });
  assert.equal(limited.status, "ok");
  const down = await findRecentTurns("user-1", 3, {
    config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fakeMongo({ findError: true }).factory, timeoutMs: 200,
  });
  assert.equal(down.status, "unavailable");
  assert.deepEqual(down.turns, []);
});

test("chat route: recupera memoria antes del modelo, persiste tras exito y audita solo con digests", () => {
  const route = readFileSync(new URL("../app/api/isabella/chat/route.ts", import.meta.url), "utf8");
  assert.match(route, /searchUserMemories\(session\.user\.id, parsed\.data\.message\)/);
  assert.match(route, /findRecentTurns\(session\.user\.id, 3\)/);
  assert.match(route, /memoriesToContextItem\(memoryTexts\)/);
  assert.ok(route.indexOf("await searchUserMemories(") < route.indexOf("await handleIsabellaRequest("));
  assert.ok(route.indexOf("addUserMemories(session.user.id, parsed.data.message, replyText") > route.indexOf("if (record.success !== true"));
  assert.match(route, /archiveMemoryTurn\(\{/);
  assert.match(route, /Promise\.allSettled\(\[/);
  assert.match(route, /recordMemoryEvent\(\{ \.\.\.prismaBase, provider: "mem0", status: mem0WriteStatus \}\)/);
  assert.match(route, /recordMemoryEvent\(\{ \.\.\.prismaBase, provider: "mongodb", status: mongoWriteStatus \}\)/);
  assert.match(route, /persistence: \{ mem0: mem0WriteStatus, mongodb: mongoWriteStatus, audit: auditStatus \}/);
  assert.match(route, /memory: \{/);
});

test("mongo: probeMongoReadiness hace ping y falla cerrado", async () => {
  const fake = fakeMongo();
  assert.equal(await probeMongoReadiness({
    config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fake.factory, timeoutMs: 200,
  }), true);
  assert.deepEqual(fake.calls.command, [{ ping: 1 }]);
  assert.equal(await probeMongoReadiness({ config: null }), false);
  assert.equal(await probeMongoReadiness({
    config: { uri: "mongodb://localhost", dbName: "tamv" }, dbFactory: fakeMongo({ pingError: true }).factory,
  }), false);
});
