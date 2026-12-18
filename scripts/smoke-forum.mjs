#!/usr/bin/env node
/**
 * Prueba de extremo a extremo del foro contra un servidor y una base locales.
 *
 * Crea cuentas reales, publica, modera y sanciona. Por eso se niega a correr
 * contra cualquier host que no sea local. No usar contra producción.
 *
 * Uso:
 *   BASE_URL=http://localhost:3000 DATABASE_URL=postgresql://…@localhost/… pnpm smoke:forum
 */
import assert from "node:assert/strict";
import pg from "pg";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const databaseUrl = process.env.DATABASE_URL;
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

if (!databaseUrl || !LOCAL.has(new URL(base).hostname) || !LOCAL.has(new URL(databaseUrl).hostname)) {
  process.stderr.write("smoke:forum sólo corre con BASE_URL y DATABASE_URL locales.\n");
  process.exit(2);
}

const db = new pg.Client({ connectionString: databaseUrl });
const run = Date.now().toString(36);
let passed = 0;
const failures = [];

async function check(name, work) {
  try {
    await work();
    passed += 1;
  } catch (error) {
    failures.push(`${name}: ${error.message.split("\n").slice(0, 4).join(" | ")}`);
  }
}

async function call(user, method, path, body) {
  const headers = { origin: new URL(base).origin };
  if (user?.cookie) headers.cookie = user.cookie;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(new URL(path, base), { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let data = text;
  try { data = JSON.parse(text); } catch { /* texto plano */ }
  return { status: response.status, data };
}

function expect(response, status) {
  assert.equal(response.status, status, `HTTP ${response.status} ${JSON.stringify(response.data).slice(0, 200)}`);
  return response.data;
}

async function signUp(name) {
  const email = `${name}-${run}@smoke.test`;
  const response = await fetch(new URL("/api/auth/sign-up/email", base), {
    method: "POST",
    headers: { origin: new URL(base).origin, "content-type": "application/json" },
    body: JSON.stringify({ name, email, password: `Smoke-${run}-password` }),
  });
  assert.equal(response.status, 200, `registro ${name}: ${response.status} ${await response.clone().text()}`);
  const cookie = response.headers.getSetCookie().map((item) => item.split(";")[0]).join("; ");
  return { name, email, cookie };
}

const promote = (user, role) => db.query('UPDATE public."user" SET role=$2 WHERE email=$1', [user.email, role]);

async function main() {
  await db.connect();
  const author = await signUp("autora");
  const helper = await signUp("colaborador");
  const mod = await signUp("moderacion");
  await promote(mod, "editor");

  let topicId;
  let replyId;
  const topic = { title: `Pregunta de prueba ${run}`, body: "¿Cómo se verifica la huella de una publicación del foro?", category: "general" };

  await check("visitante lee pero no escribe", async () => {
    expect(await call(null, "GET", "/api/forum/topics"), 200);
    expect(await call(null, "POST", "/api/forum/topics", topic), 401);
  });
  await check("origen ajeno rechazado", async () => {
    const response = await fetch(new URL("/api/forum/topics", base), { method: "POST", headers: { origin: "https://evil.example", cookie: author.cookie, "content-type": "application/json" }, body: JSON.stringify(topic) });
    assert.equal(response.status, 403);
  });
  await check("categorías: publicar pregunta con etiquetas y encuesta", async () => {
    const data = expect(await call(author, "POST", "/api/forum/topics", { ...topic, kind: "question", tags: ["Verificación", "foro"], pollOptions: ["Sí", "No"] }), 201);
    topicId = data.topic.id;
    assert.deepEqual(data.topic.tags, ["verificacion", "foro"]);
  });
  await check("cuenta nueva no publica citables, anuncios ni demasiados enlaces", async () => {
    expect(await call(author, "POST", "/api/forum/topics", { ...topic, kind: "publication", license: "CC-BY-4.0" }), 403);
    expect(await call(author, "POST", "/api/forum/topics", { ...topic, kind: "announcement" }), 403);
    expect(await call(author, "POST", "/api/forum/topics", { ...topic, body: "enlaces ".concat("https://a.example ".repeat(6)) }), 403);
  });
  await check("responder, citar y notificar", async () => {
    replyId = expect(await call(helper, "POST", `/api/forum/topics/${topicId}/replies`, { body: "Se recalcula el SHA-256 del título y el cuerpo." }), 201).reply.id;
    expect(await call(author, "POST", `/api/forum/topics/${topicId}/replies`, { body: "Gracias, probando la cita.", parentReplyId: replyId }), 201);
    const inbox = expect(await call(author, "GET", "/api/forum/notifications"), 200);
    assert.ok(inbox.notifications.some((item) => item.type === "reply"));
    const helperInbox = expect(await call(helper, "GET", "/api/forum/notifications"), 200);
    assert.ok(helperInbox.unreadCount >= 1);
    expect(await call(helper, "PATCH", "/api/forum/notifications", { markAll: true }), 200);
  });
  await check("editar: sólo la autora, con historial", async () => {
    expect(await call(helper, "PATCH", `/api/forum/topics/${topicId}`, { body: "Intento de edición ajena sobre el texto." }), 403);
    expect(await call(author, "PATCH", `/api/forum/topics/${topicId}`, { body: "¿Cómo se verifica la huella? Texto corregido." }), 200);
    expect(await call(helper, "PATCH", `/api/forum/topics/${topicId}/replies/${replyId}`, { body: "Se recalcula el SHA-256 de la versión vigente." }), 200);
    const history = expect(await call(null, "GET", `/api/forum/topics/${topicId}/revisions`), 200);
    assert.deepEqual(history.revisions.map((item) => item.version), [2, 1]);
    expect(await call(null, "GET", `/api/forum/topics/${topicId}/revisions?replyId=${replyId}`), 200);
  });
  await check("respuesta aceptada", async () => {
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/accept`, { replyId }), 403);
    expect(await call(author, "POST", `/api/forum/topics/${topicId}/accept`, { replyId }), 200);
    const read = expect(await call(null, "GET", `/api/forum/topics/${topicId}`), 200);
    assert.equal(read.topic.acceptedReplyId, replyId);
    assert.equal("userId" in read.topic, false);
  });
  await check("reacciones, voto, guardar y seguir", async () => {
    assert.equal(expect(await call(helper, "POST", `/api/forum/topics/${topicId}/reactions`, {}), 200).liked, true);
    assert.equal(expect(await call(author, "POST", `/api/forum/topics/${topicId}/reactions`, { replyId }), 200).likeCount, 1);
    const read = expect(await call(helper, "GET", `/api/forum/topics/${topicId}`), 200);
    const options = read.topic.pollOptions ?? read.topic.poll;
    assert.equal(options.length, 2);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/participation`, { optionId: options[0].id }), 200);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/participation`, { optionId: options[1].id }), 200);
    const state = expect(await call(helper, "POST", `/api/forum/topics/${topicId}/subscription`, { bookmarked: true }), 200);
    assert.equal(state.bookmarked, true);
    const saved = expect(await call(helper, "GET", "/api/forum/topics?mine=bookmarks"), 200);
    assert.ok(saved.topics.some((item) => item.id === topicId));
    expect(await call(null, "GET", "/api/forum/topics?mine=bookmarks"), 401);
  });
  await check("búsqueda, filtros, etiquetas y colaboradores", async () => {
    for (const query of ["tag=verificacion", "kind=question", "sort=top", "sort=newest", `q=${run}`]) {
      const data = expect(await call(null, "GET", `/api/forum/topics?${query}`), 200);
      assert.ok(data.topics.some((item) => item.id === topicId), query);
    }
    assert.equal(expect(await call(null, "GET", "/api/forum/topics?q=%25%25"), 200).topics.length, 0);
    expect(await call(null, "GET", "/api/forum/topics?sort=unanswered"), 200);
    assert.ok(expect(await call(null, "GET", "/api/forum/tags"), 200).tags.length > 0);
    assert.ok(expect(await call(null, "GET", "/api/forum/contributors"), 200).contributors.length > 0);
  });
  await check("citas en tres formatos", async () => {
    for (const format of ["text", "bibtex", "csl"]) expect(await call(null, "GET", `/api/forum/topics/${topicId}/citation?format=${format}`), 200);
    expect(await call(null, "GET", `/api/forum/topics/${topicId}/citation?format=xml`), 400);
  });
  await check("miembro establecido publica citable y evento con asistencia", async () => {
    await db.query(`UPDATE public."user" SET "createdAt" = now() - interval '3 days' WHERE email=$1`, [author.email]);
    // Antigüedad sola no basta: hacen falta además 3 publicaciones visibles.
    assert.equal(expect(await call(author, "GET", "/api/forum/me"), 200).level, "new");
    expect(await call(author, "POST", `/api/forum/topics/${topicId}/replies`, { body: "Tercera publicación visible de la autora." }), 201);
    assert.equal(expect(await call(author, "GET", "/api/forum/me"), 200).level, "member");
    expect(await call(author, "POST", "/api/forum/topics", { ...topic, title: `Publicación ${run}`, kind: "publication", license: "CC-BY-4.0" }), 201);
    const event = expect(await call(author, "POST", "/api/forum/topics", { ...topic, title: `Evento ${run}`, kind: "event", eventStartsAt: new Date(Date.now() + 86_400_000).toISOString() }), 201);
    expect(await call(helper, "POST", `/api/forum/topics/${event.topic.id}/participation`, { attending: true }), 200);
    expect(await call(helper, "POST", `/api/forum/topics/${event.topic.id}/participation`, { attending: false }), 200);
  });
  await check("reportes: cola privada y resolución", async () => {
    const reason = "spam";
    expect(await call(author, "POST", "/api/forum/reports", { targetType: "topic", targetId: topicId, reason }), 400);
    const report = expect(await call(helper, "POST", "/api/forum/reports", { targetType: "topic", targetId: topicId, reason }), 201);
    expect(await call(helper, "POST", "/api/forum/reports", { targetType: "topic", targetId: topicId, reason }), 409);
    expect(await call(helper, "GET", "/api/forum/reports"), 403);
    expect(await call(mod, "GET", "/api/forum/reports"), 200);
    expect(await call(mod, "PATCH", `/api/forum/reports/${report.report.id}`, { action: "dismiss", note: "Revisado en la prueba automática." }), 200);
    const dismissedInbox = expect(await call(helper, "GET", "/api/forum/notifications"), 200);
    assert.ok(dismissedInbox.notifications.some((item) => item.type === "report_resolved" && item.topicId === topicId));

    const hideReport = expect(await call(author, "POST", "/api/forum/reports", { targetType: "reply", targetId: replyId, reason }), 201);
    expect(await call(mod, "PATCH", `/api/forum/reports/${hideReport.report.id}`, { action: "hide", note: "La respuesta infringe las reglas de la comunidad." }), 200);
    const reporterInbox = expect(await call(author, "GET", "/api/forum/notifications"), 200);
    assert.ok(reporterInbox.notifications.some((item) => item.type === "report_resolved" && item.replyId === replyId));
    const replyAuthorInbox = expect(await call(helper, "GET", "/api/forum/notifications"), 200);
    assert.ok(replyAuthorInbox.notifications.some((item) => item.type === "moderation" && item.replyId === replyId));
    expect(await call(mod, "POST", "/api/forum/moderation", { entityType: "reply", entityId: replyId, visibility: "visible", reason: "Restauración tras validar el flujo de reporte." }), 200);
  });
  await check("moderación: ocultar, restaurar, cerrar y fijar", async () => {
    const reason = "Motivo suficiente para la prueba.";
    expect(await call(helper, "POST", "/api/forum/moderation", { entityType: "reply", entityId: replyId, visibility: "hidden", reason }), 403);
    expect(await call(mod, "POST", "/api/forum/moderation", { entityType: "reply", entityId: replyId, visibility: "hidden", reason }), 200);
    expect(await call(null, "GET", `/api/forum/topics/${topicId}/revisions?replyId=${replyId}`), 404);
    expect(await call(mod, "POST", "/api/forum/moderation", { entityType: "reply", entityId: replyId, visibility: "visible", reason }), 200);
    expect(await call(mod, "PATCH", `/api/forum/topics/${topicId}/moderation`, { status: "locked", reason }), 200);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/replies`, { body: "No debería entrar." }), 409);
    expect(await call(mod, "PATCH", `/api/forum/topics/${topicId}/moderation`, { status: "open", reason }), 200);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/pin`, { pinned: true, reason }), 403);
    expect(await call(mod, "POST", `/api/forum/topics/${topicId}/pin`, { pinned: true, reason }), 200);
    expect(await call(mod, "GET", `/api/forum/topics/${topicId}/moderation`), 200);
    expect(await call(mod, "POST", `/api/forum/topics/${topicId}/pin`, { pinned: false, reason }), 200);
  });
  await check("silencio temporal bloquea escritura y se levanta", async () => {
    expect(await call(helper, "POST", "/api/forum/sanctions", { email: author.email, days: 1, reason: "Intento sin permisos." }), 403);
    expect(await call(mod, "POST", "/api/forum/sanctions", { email: helper.email, days: 2, reason: "Sanción de la prueba automática." }), 200);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/replies`, { body: "Silenciado." }), 403);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/reactions`, {}), 403);
    expect(await call(helper, "PATCH", `/api/forum/topics/${topicId}/replies/${replyId}`, { body: "Edición estando silenciado." }), 403);
    expect(await call(mod, "POST", "/api/forum/sanctions", { email: helper.email, action: "lift" }), 200);
    expect(await call(helper, "POST", `/api/forum/topics/${topicId}/replies`, { body: "De vuelta tras levantar el silencio." }), 201);
  });
  await check("exportación propia sin datos ajenos", async () => {
    const data = expect(await call(helper, "GET", "/api/forum/me/export"), 200);
    assert.equal(data.schema, "tamv-forum-export/v1");
    assert.equal(data.topics.length, 0);
    assert.ok(data.replies.length >= 2);
    expect(await call(null, "GET", "/api/forum/me/export"), 401);
  });
  await check("Isabella responde con fuentes y enlaza temas del foro", async () => {
    const topic = expect(await call(null, "GET", `/api/forum/topics/${topicId}`), 200);
    const title = (topic.topic ?? topic).title;
    const reply = expect(await call(author, "POST", "/api/isabella/ask", { question: `reglas del foro ${title}`.slice(0, 500) }), 200);
    assert.equal(reply.data.mode, "local_extractive");
    assert.ok(reply.data.relatedTopics.some((item) => item.id === topicId));
  });
  await check("eliminar lo propio retira de la vista pública", async () => {
    expect(await call(helper, "DELETE", `/api/forum/topics/${topicId}`, {}), 403);
    expect(await call(author, "DELETE", `/api/forum/topics/${topicId}`, {}), 200);
    expect(await call(null, "GET", `/api/forum/topics/${topicId}`), 404);
    expect(await call(null, "GET", `/api/forum/topics/${topicId}/citation`), 404);
    expect(await call(mod, "POST", "/api/forum/moderation", { entityType: "topic", entityId: topicId, visibility: "visible", reason: "Intento de restaurar lo retirado." }), 409);
  });
  await check("páginas del foro responden", async () => {
    for (const path of ["/foro", "/foro/reglas", "/comunidad", "/api/v1/community/status", "/api/v1/community/modules"]) {
      expect(await call(null, "GET", path), 200);
    }
  });

  await db.end();
  process.stdout.write(`smoke:forum: ${passed} escenarios correctos, ${failures.length} fallidos.\n`);
  for (const failure of failures) process.stderr.write(`  ✗ ${failure}\n`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}

await main();
