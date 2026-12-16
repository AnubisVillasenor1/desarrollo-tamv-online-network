import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const route = await readFile(new URL("../app/api/assistant/route.ts", import.meta.url), "utf8");
const chat = await readFile(new URL("../components/isabella/isabella-chat.tsx", import.meta.url), "utf8");
const privacy = await readFile(new URL("../app/privacidad/page.tsx", import.meta.url), "utf8");

test("generative Isabella chat discloses external processing and blocks unsafe input before sending", () => {
  assert.match(chat, /Vercel AI Gateway/);
  assert.match(chat, /No compartas contraseñas, tokens, datos personales sensibles/i);
  assert.match(chat, /Privacy notice|Aviso de privacidad/);
  assert.match(chat, /scanForSecrets\(conversationText\)/);
  assert.match(chat, /This conversation contains a recognizable credential/i);
  assert.match(chat, /Esta conversación contiene una credencial reconocible/i);
});

test("the assistant endpoint rejects credentials in conversation history before external inference", () => {
  assert.match(route, /scanForSecrets\(conversationText\)/);
  assert.ok(route.indexOf("scanForSecrets(conversationText)") < route.indexOf("return createAgentUIStreamResponse("));
  assert.match(route, /status: 422/);
  assert.match(route, /La solicitud contiene una credencial reconocible/);
});

test("privacy notice describes the actual bounded chat context and external processor", () => {
  assert.match(route, /messages\.slice\(-16\)/);
  assert.match(privacy, /hasta 16 mensajes procesados por el endpoint/);
  assert.match(privacy, /Vercel AI Gateway/);
  assert.match(privacy, /no guarda el historial conversacional en la base de datos de TAMV/i);
  assert.match(privacy, /no garantiza ni determina los plazos de retención/i);
});
