import assert from "node:assert/strict";
import test from "node:test";

import {
  DEEPSEEK_ALLOWED_MODELS,
  callDeepSeek,
  chatWithDeepSeek,
  loadDeepSeekConfig,
} from "../lib/isabella/model/index.ts";
import { handleIsabellaRequest, isabellaManifest } from "../lib/isabella/api.ts";

const API_KEY = "sk-test-deepseek-0123456789abcdef";
const FIXED_NOW = () => new Date("2026-12-24T12:00:00.000Z");

const validEnv = {
  DEEPSEEK_API_KEY: API_KEY,
  DEEPSEEK_BASE_URL: "https://api.deepseek.com",
  DEEPSEEK_MODEL: "deepseek-flash",
  DEEPSEEK_TIMEOUT_MS: "5000",
  DEEPSEEK_MAX_TOKENS: "512",
  DEEPSEEK_REASONING: "off",
};

const jsonResponse = (value, init = {}) => new Response(JSON.stringify(value), {
  status: init.status ?? 200,
  headers: { "content-type": "application/json", ...(init.headers ?? {}) },
});

const completion = (content, extra = {}) => jsonResponse({
  choices: [{ message: { content, ...(extra.reasoning ? { reasoning_content: extra.reasoning } : {}) } }],
  usage: { prompt_tokens: 11, completion_tokens: 4, total_tokens: 15 },
});

test("configuración DeepSeek es fail-closed y nunca refleja la clave", () => {
  const missing = loadDeepSeekConfig({});
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, "not_configured");

  const loaded = loadDeepSeekConfig(validEnv);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.config.model, "deepseek-flash");
  assert.equal(loaded.config.baseUrl, "https://api.deepseek.com");
  assert.equal(loaded.config.timeoutMs, 5000);
  assert.equal(loaded.config.maxTokens, 512);
  assert.equal(loaded.config.reasoning, "off");
  assert.deepEqual([...loaded.config.allowedModels], [...DEEPSEEK_ALLOWED_MODELS]);
  assert.equal(JSON.stringify(loadDeepSeekConfig({ ...validEnv, DEEPSEEK_MODEL: "bad" })).includes(API_KEY), false);

  const cases = [
    { ...validEnv, DEEPSEEK_API_KEY: "corta" },
    { ...validEnv, DEEPSEEK_API_KEY: `${API_KEY} con-espacio` },
    { ...validEnv, DEEPSEEK_API_KEY: `${API_KEY}\u0000` },
    { ...validEnv, DEEPSEEK_BASE_URL: "" },
    { ...validEnv, DEEPSEEK_BASE_URL: "http://api.deepseek.com" },
    { ...validEnv, DEEPSEEK_BASE_URL: "https://api.deepseek.com/v1" },
    { ...validEnv, DEEPSEEK_BASE_URL: "https://api.deepseek.com:443" },
    { ...validEnv, DEEPSEEK_BASE_URL: "https://user:pass@api.deepseek.com" },
    { ...validEnv, DEEPSEEK_BASE_URL: "https://api.deepseek.com/?x=1" },
    { ...validEnv, DEEPSEEK_BASE_URL: "https://evil.example" },
    { ...validEnv, DEEPSEEK_MODEL: "deepseek-unknown" },
    { ...validEnv, DEEPSEEK_MODEL: "gpt-4o" },
    { ...validEnv, DEEPSEEK_TIMEOUT_MS: "999" },
    { ...validEnv, DEEPSEEK_TIMEOUT_MS: "120001" },
    { ...validEnv, DEEPSEEK_TIMEOUT_MS: "1e4" },
    { ...validEnv, DEEPSEEK_TIMEOUT_MS: "5000.5" },
    { ...validEnv, DEEPSEEK_MAX_TOKENS: "63" },
    { ...validEnv, DEEPSEEK_MAX_TOKENS: "8193" },
    { ...validEnv, DEEPSEEK_MAX_TOKENS: "-1" },
    { ...validEnv, DEEPSEEK_REASONING: "max" },
  ];
  for (const env of cases) {
    const result = loadDeepSeekConfig(env);
    assert.equal(result.ok, false, JSON.stringify(env));
    assert.equal(result.reason, "invalid_config", JSON.stringify(env));
    assert.equal(String(result.detail).includes(API_KEY), false);
    assert.equal(String(result.detail).includes("pass"), false);
  }
});

test("cliente DeepSeek usa host fijo, redirecciones bloqueadas y sin propagar el cuerpo de error", async () => {
  const loaded = loadDeepSeekConfig({ ...validEnv, DEEPSEEK_REASONING: "high" });
  assert.equal(loaded.ok, true);
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    return completion("Respuesta", { reasoning: "interno" });
  };
  const result = await callDeepSeek({
    model: "deepseek-flash",
    messages: [{ role: "user", content: "hola" }],
    maxTokens: 256,
    reasoning: "high",
  }, { config: loaded.config, fetchImpl });

  assert.equal(result.ok, true);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, "https://api.deepseek.com/chat/completions");
  assert.equal(seen[0].init.redirect, "error");
  assert.equal(seen[0].init.credentials, "omit");
  assert.equal(seen[0].init.headers.authorization, `Bearer ${API_KEY}`);
  const body = JSON.parse(seen[0].init.body);
  assert.equal(body.stream, false);
  assert.equal(body.max_tokens, 256);
  assert.deepEqual(body.thinking, { type: "enabled" });
  assert.equal(body.reasoning_effort, "high");
  assert.equal(result.content, "Respuesta");
  assert.deepEqual(result.usage, { prompt_tokens: 11, completion_tokens: 4, total_tokens: 15 });

  const failing = async (status, text = "detalle remoto sensible") => {
    const result = await callDeepSeek({
      model: "deepseek-flash",
      messages: [{ role: "user", content: "hola" }],
      maxTokens: 128,
      reasoning: "off",
    }, { config: loaded.config, fetchImpl: async () => new Response(text, { status }) });
    return result;
  };
  const auth = await failing(401);
  assert.equal(auth.ok, false);
  assert.equal(auth.code, "MODEL_AUTH_FAILED");
  assert.equal(JSON.stringify(auth).includes("remoto sensible"), false);
  assert.equal((await failing(403)).code, "MODEL_AUTH_FAILED");
  assert.equal((await failing(429)).code, "MODEL_RATE_LIMITED");
  assert.equal((await failing(500)).code, "MODEL_UPSTREAM_ERROR");

  const badJson = await callDeepSeek({ model: "deepseek-chat", messages: [], maxTokens: 64, reasoning: "off" }, {
    config: loaded.config,
    fetchImpl: async () => new Response("no-json", { status: 200 }),
  });
  assert.equal(badJson.code, "MODEL_INVALID_RESPONSE");

  const empty = await callDeepSeek({ model: "deepseek-chat", messages: [], maxTokens: 64, reasoning: "off" }, {
    config: loaded.config,
    fetchImpl: async () => completion("   "),
  });
  assert.equal(empty.code, "MODEL_INVALID_RESPONSE");

  const huge = await callDeepSeek({ model: "deepseek-chat", messages: [], maxTokens: 64, reasoning: "off" }, {
    config: loaded.config,
    fetchImpl: async () => new Response("x".repeat(600 * 1024), { status: 200 }),
  });
  assert.equal(huge.code, "MODEL_INVALID_RESPONSE");

  const timedOut = await callDeepSeek({ model: "deepseek-chat", messages: [], maxTokens: 64, reasoning: "off" }, {
    config: { ...loaded.config, timeoutMs: 20 },
    fetchImpl: (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    }),
  });
  assert.equal(timedOut.code, "MODEL_TIMEOUT");
  assert.equal(timedOut.status, 504);
});

test("chatWithDeepSeek reutiliza LUMEN, redacta PII y audita sin devolver razonamiento", async () => {
  const loaded = loadDeepSeekConfig(validEnv);
  assert.equal(loaded.ok, true);
  const sent = [];
  const fetchImpl = async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return completion("Hola persona@ejemplo.org", { reasoning: "interno que no sale" });
  };

  const blocked = await chatWithDeepSeek({ message: "dato personal", dataClasses: ["personal"] }, { config: loaded.config, fetchImpl });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.status, 403);
  assert.equal(sent.length, 0);

  const changedModel = await chatWithDeepSeek({ message: "hola", model: "deepseek-reasoner" }, { config: loaded.config, fetchImpl });
  assert.equal(changedModel.ok, false);
  assert.equal(changedModel.code, "INVALID_MODEL_REQUEST");
  assert.equal(sent.length, 0);

  const githubToken = `ghp_${"A1b2C3d4E5f6G7h8I9j0".repeat(2)}`;
  const result = await chatWithDeepSeek({
    message: "escribe a persona@ejemplo.org",
    context: [{ title: "Fuente", text: `texto con token ${githubToken}`, url: "https://x.test/a?token=VALOR_SECRETO&q=1" }],
  }, { config: loaded.config, fetchImpl, now: FIXED_NOW });
  assert.equal(result.ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].model, "deepseek-flash");
  const prompt = JSON.stringify(sent[0].messages);
  for (const leaked of ["persona@ejemplo.org", "VALOR_SECRETO", githubToken]) assert.equal(prompt.includes(leaked), false, leaked);
  assert.equal(result.audit.provider, "deepseek");
  assert.equal(result.audit.has_reasoning_content, true);
  assert.equal(JSON.stringify(result).includes("interno que no sale"), false);
  assert.equal(JSON.stringify(result).includes(API_KEY), false);
  assert.equal(result.content, "Hola [CORREO REDACTADO]");
  assert.equal(result.audit.redaction_summary.stripped_query_params_in_urls, 1);

  const secretOutput = await chatWithDeepSeek({ message: "hola" }, {
    config: loaded.config,
    fetchImpl: async () => completion("-----BEGIN " + "PRIVATE KEY-----\nAAAA\n-----END " + "PRIVATE KEY-----"),
  });
  assert.equal(secretOutput.ok, false);
  assert.equal(secretOutput.code, "SECRET_MATERIAL");

  const rateLimited = await chatWithDeepSeek({ message: "hola" }, {
    config: loaded.config,
    fetchImpl: async () => new Response("{}", { status: 429 }),
  });
  assert.equal(rateLimited.ok, false);
  assert.equal(rateLimited.code, "MODEL_RATE_LIMITED");
});

test("ISA-API expone model/deepseek/chat opcional con token interno y configuración fail-closed", async () => {
  const token = "token-interno-isabella-0123456789";
  const loaded = loadDeepSeekConfig(validEnv);
  assert.equal(loaded.ok, true);
  const call = (body, extraOptions = {}) => handleIsabellaRequest(
    new Request("http://localhost/api/v1/isabella/model/deepseek/chat", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ["model", "deepseek", "chat"],
    { env: { TAMV_INTERNAL_API_TOKEN: token }, now: FIXED_NOW, governanceAuthorize: () => null, ...extraOptions },
  );

  const manifest = isabellaManifest();
  assert.ok(manifest.endpoints.includes("POST model/deepseek/chat"));

  const unconfigured = await call({ message: "hola" });
  assert.equal(unconfigured.status, 503);
  assert.equal((await unconfigured.json()).error, "MODEL_NOT_CONFIGURED");

  const fetchImpl = async (_url, init) => {
    assert.equal(init.headers.authorization, `Bearer ${API_KEY}`);
    return completion("respuesta gobernada");
  };
  const ok = await call({ message: "hola" }, { deepseek: { config: loaded.config, fetchImpl } });
  assert.equal(ok.status, 200);
  const okBody = await ok.json();
  assert.equal(okBody.success, true);
  assert.equal(okBody.data.provider, "deepseek");
  assert.equal(okBody.data.audit.provider, "deepseek");
  assert.equal(okBody.data.content, "respuesta gobernada");
  assert.equal(JSON.stringify(okBody).includes(API_KEY), false);

  const invalid = await call({ message: "x" }, { deepseek: { config: loaded.config, fetchImpl } });
  assert.equal(invalid.status, 422);
});
