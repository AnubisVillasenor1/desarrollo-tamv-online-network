import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

import { RequestBodyError, readJsonBody } from "../lib/http.ts";
import { DEFAULT_ISABELLA_MODEL, chatWithModel, loadModelConfig } from "../lib/isabella/model/index.ts";
import {
  PUBLIC_ASK_DEFAULT_LANGUAGE,
  PUBLIC_ASK_MAX_BODY_BYTES,
  PUBLIC_ASK_MAX_QUESTION_LENGTH,
  SUPPORTED_LANGUAGES,
  isSupportedLanguage,
  validatePublicAskPayload,
} from "../lib/isabella/public-ask.ts";

const root = resolve(process.cwd());
const read = (path) => readFileSync(resolve(root, path), "utf8");
const loaded = loadModelConfig({});
assert.equal(loaded.ok, true);
const config = loaded.config;

function recorder(response = { text: "respuesta de prueba", usage: { inputTokens: 8, outputTokens: 3, totalTokens: 11 } }) {
  const sent = [];
  const generate = async (request) => {
    sent.push(request);
    return response;
  };
  return { sent, generate };
}

test("consulta pública acepta los 12 idiomas, recorta la pregunta y usa español por defecto", () => {
  assert.deepEqual([...SUPPORTED_LANGUAGES], [
    "es", "en", "pt", "fr", "de", "it", "zh-CN", "ja", "ko", "hi", "ar", "ru",
  ]);
  assert.equal(SUPPORTED_LANGUAGES.length, 12);
  assert.equal(PUBLIC_ASK_MAX_QUESTION_LENGTH, 600);
  assert.equal(PUBLIC_ASK_MAX_BODY_BYTES, 8_192);
  assert.equal(PUBLIC_ASK_DEFAULT_LANGUAGE, "es");

  assert.deepEqual(validatePublicAskPayload({ question: "  Hola Isabella  " }), {
    ok: true,
    question: "Hola Isabella",
    language: "es",
  });
  for (const language of SUPPORTED_LANGUAGES) {
    assert.equal(isSupportedLanguage(language), true);
    assert.deepEqual(validatePublicAskPayload({ question: "Consulta sintética", language }), {
      ok: true,
      question: "Consulta sintética",
      language,
    });
  }
});

test("consulta pública rechaza cuerpos, preguntas e idiomas inválidos", () => {
  for (const payload of [null, [], {}, { question: 42 }, { question: ["texto"] }]) {
    assert.equal(validatePublicAskPayload(payload).status, 400);
  }
  const empty = validatePublicAskPayload({ question: "   " });
  assert.equal(empty.ok, false);
  assert.equal(empty.status, 400);
  const long = validatePublicAskPayload({ question: "a".repeat(601) });
  assert.equal(long.ok, false);
  assert.equal(long.status, 413);
  const unsupported = validatePublicAskPayload({ question: "Hola", language: "xx" });
  assert.equal(unsupported.ok, false);
  assert.equal(unsupported.status, 400);
  const nonString = validatePublicAskPayload({ question: "Hola", language: 7 });
  assert.equal(nonString.ok, false);
  assert.equal(nonString.status, 400);
});

test("readJsonBody aplica el límite de 8 KiB UTF-8 y clasifica errores del cuerpo", async () => {
  const request = (body, headers = {}) => new Request("https://tamv.example/api/public/ask", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
  assert.equal(await readJsonBody(request(JSON.stringify({ question: "Hola" }), { "content-type": "application/json; charset=utf-8" }), PUBLIC_ASK_MAX_BODY_BYTES).then((value) => value.question), "Hola");

  const cases = [
    [request("texto", { "content-type": "text/plain" }), "unsupported_media_type"],
    [request(JSON.stringify({ question: "Hola" }), { "content-type": "text/application/json" }), "unsupported_media_type"],
    [request("{", {}), "invalid_json"],
    [request(new Uint8Array([0xff, 0xfe]), {}), "invalid_utf8"],
    [request(JSON.stringify({ question: "á".repeat(5_000) })), "payload_too_large"],
    [request(JSON.stringify({ question: "Hola" }), { "content-length": "9000" }), "payload_too_large"],
  ];
  for (const [input, code] of cases) {
    await assert.rejects(
      () => readJsonBody(input, PUBLIC_ASK_MAX_BODY_BYTES),
      (error) => {
        assert.ok(error instanceof RequestBodyError);
        assert.equal(error.code, code);
        return true;
      },
    );
  }
});

test("gateway respeta idioma obligatorio whitelisteado y lo registra en auditoría", async () => {
  const { sent, generate } = recorder();
  const result = await chatWithModel(
    {
      message: "¿Qué límites tiene TAMV?",
      dataClasses: ["public"],
      consentGranted: false,
      humanApproved: false,
      riskLevel: "medium",
      purpose: "public_ask",
      responseLanguage: "ja",
    },
    { config, generate },
  );
  assert.equal(result.ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].model, DEFAULT_ISABELLA_MODEL);
  assert.match(sent[0].messages[0].content, /idioma "ja"/);
  assert.doesNotMatch(sent[0].messages[0].content, /Responde en español, con precisión/);
  assert.equal(result.audit.response_language, "ja");
  assert.equal(result.audit.purpose, "public_ask");

  const invalid = recorder();
  const rejected = await chatWithModel(
    { message: "consulta sintética", responseLanguage: "xx" },
    { config, generate: invalid.generate },
  );
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "INVALID_MODEL_REQUEST");
  assert.equal(invalid.sent.length, 0);

  const defaultLanguage = recorder();
  const base = await chatWithModel(
    { message: "consulta sintética" },
    { config, generate: defaultLanguage.generate },
  );
  assert.equal(base.ok, true);
  assert.match(defaultLanguage.sent[0].messages[0].content, /Responde en español, con precisión/);
  assert.equal("response_language" in base.audit, false);
});

test("ruta pública /api/public/ask reutiliza origen, límite compartido, cuerpo acotado y gateway gobernado", () => {
  const route = read("app/api/public/ask/route.ts");
  assert.match(route, /export const runtime = "nodejs"/);
  assert.match(route, /isSameOriginRequest\(request\)/);
  assert.match(route, /enforcePublicRateLimit\(request, PUBLIC_ASK_RATE_LIMIT\)/);
  assert.match(route, /if \(rateLimited\) return rateLimited/);
  assert.match(route, /readJsonBody\(request, PUBLIC_ASK_MAX_BODY_BYTES\)/);
  assert.match(route, /validatePublicAskPayload\(payload\)/);
  assert.match(route, /loadModelConfig\(process\.env\)/);
  assert.match(route, /chatWithModel\(/);
  assert.match(route, /responseLanguage: validated\.language/);
  assert.match(route, /"Content-Type": "text\/plain; charset=utf-8"/);
  assert.match(route, /"Cache-Control": "no-store, no-transform"/);
  assert.match(route, /"X-Content-Type-Options": "nosniff"/);
  assert.doesNotMatch(route, /OPENAI_API_KEY|LOVABLE_API_KEY|UPSTASH|SUPABASE|streamText/);
  assert.doesNotMatch(route, /streamText/);
  const handler = route.slice(route.indexOf("export async function POST"));
  assert.ok(handler.indexOf("isSameOriginRequest(request)") < handler.indexOf("enforcePublicRateLimit"));
  assert.ok(handler.indexOf("enforcePublicRateLimit") < handler.indexOf("readJsonBody"));
  assert.ok(handler.indexOf("readJsonBody") < handler.indexOf("chatWithModel("));
});

test("ruta pública responde errores acotados sin invocar al modelo", async () => {
  const { POST } = await import("../app/api/public/ask/route.ts");
  const call = (options = {}) => POST(new Request("https://tamv.example/api/public/ask", {
    method: "POST",
    headers: {
      origin: "https://tamv.example",
      host: "tamv.example",
      "content-type": "application/json",
      ...(options.headers ?? {}),
    },
    body: options.body,
  }));

  const crossOrigin = await POST(new Request("https://tamv.example/api/public/ask", {
    method: "POST",
    headers: { origin: "https://otro.example", host: "tamv.example", "content-type": "application/json" },
    body: JSON.stringify({ question: "Hola" }),
  }));
  assert.equal(crossOrigin.status, 403);
  assert.equal(crossOrigin.headers.get("cache-control"), "no-store");
  assert.equal(crossOrigin.headers.get("x-content-type-options"), "nosniff");

  const badType = await call({ headers: { "content-type": "text/plain" }, body: JSON.stringify({ question: "Hola" }) });
  assert.equal(badType.status, 415);
  const invalidJson = await call({ body: "{" });
  assert.equal(invalidJson.status, 400);
  const long = await call({ body: JSON.stringify({ question: "a".repeat(601) }) });
  assert.equal(long.status, 413);
  const badLanguage = await call({ body: JSON.stringify({ question: "Hola", language: "xx" }) });
  assert.equal(badLanguage.status, 400);
  const missing = await call({ body: JSON.stringify({}) });
  assert.equal(missing.status, 400);

  const previousModel = process.env.TAMV_ISABELLA_MODEL;
  process.env.TAMV_ISABELLA_MODEL = "https://not-a-model.example";
  try {
    const unconfigured = await call({ body: JSON.stringify({ question: "Hola" }) });
    assert.equal(unconfigured.status, 503);
    assert.doesNotMatch(await unconfigured.text(), /not-a-model|TAMV_ISABELLA_MODEL/);
  } finally {
    if (previousModel === undefined) delete process.env.TAMV_ISABELLA_MODEL;
    else process.env.TAMV_ISABELLA_MODEL = previousModel;
  }
});

test("UI pública usa los 12 idiomas sin Google Translate ni almacenamiento local", () => {
  const component = read("components/isabella/isabella-public-ask.tsx");
  const page = read("app/isabella/page.tsx");
  assert.match(component, /fetch\("\/api\/public\/ask"/);
  assert.match(component, /JSON\.stringify\(\{ question: normalized, language \}\)/);
  assert.match(component, /SUPPORTED_LANGUAGES\.map/);
  assert.match(component, /Vercel AI Gateway/);
  assert.match(component, /No incluyas contraseñas, tokens ni datos personales sensibles/);
  assert.doesNotMatch(component, /translate\.google|localStorage|LanguageSelector/);
  assert.match(page, /IsabellaPublicAsk/);
});
