import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { DEFAULT_ISABELLA_MODEL, chatWithModel, loadModelConfig } from "../lib/isabella/model/index.ts";

const loaded = loadModelConfig({});
assert.equal(loaded.ok, true);
const config = loaded.config;

function recorder(response = { text: "ok", usage: { inputTokens: 14, outputTokens: 3, totalTokens: 17 } }) {
  const sent = [];
  const generate = async (request) => {
    sent.push(request);
    return response;
  };
  return { sent, generate };
}

test("AI Gateway usa el modelo del servidor y elimina PII y parámetros de URL", async () => {
  const { sent, generate } = recorder();
  const result = await chatWithModel(
    {
      message: "escribe a persona@ejemplo.org",
      context: [{ title: "t", text: "copia a a@b.com", url: "https://x.test/p?token=VALOR&q=1" }],
    },
    { config, generate },
  );
  assert.equal(result.ok, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].model, DEFAULT_ISABELLA_MODEL);
  const serializedPrompt = JSON.stringify(sent[0].messages);
  for (const leaked of ["persona@ejemplo.org", "a@b.com", "VALOR"]) {
    assert.equal(serializedPrompt.includes(leaked), false, leaked);
  }
  assert.equal(result.audit.provider, "vercel-ai-gateway");
  assert.equal(result.audit.redaction_summary.stripped_query_params_in_urls, 1);
  assert.deepEqual(result.usage, { prompt_tokens: 14, completion_tokens: 3, total_tokens: 17 });
});

test("los datos personales sin consentimiento no salen", async () => {
  const { sent, generate } = recorder();
  const result = await chatWithModel({ message: "dato", dataClasses: ["personal"] }, { config, generate });
  assert.equal(result.ok, false);
  assert.equal(sent.length, 0);
});

test("el cliente no puede seleccionar un modelo distinto al configurado por el servidor", async () => {
  const { sent, generate } = recorder();
  const result = await chatWithModel(
    { message: "hola", model: "google/gemini-3.5-flash" },
    { config, generate },
  );
  assert.equal(result.ok, false);
  assert.equal(result.code, "INVALID_MODEL_REQUEST");
  assert.equal(sent.length, 0);
});

test("AI Gateway no requiere claves de proveedor en la configuración de Isabella", () => {
  assert.equal(loaded.ok, true);
  assert.equal(loaded.config.model, DEFAULT_ISABELLA_MODEL);
  assert.equal(loadModelConfig({ TAMV_ISABELLA_MODEL: "https://api.example.test/model" }).ok, false);
});

test("el razonamiento interno del proveedor no se devuelve en la respuesta pública", async () => {
  const { generate } = recorder({
    text: "respuesta",
    reasoningText: "razonamiento interno que no debe salir",
    usage: { inputTokens: 5, outputTokens: 2, totalTokens: 7 },
  });
  const result = await chatWithModel({ message: "hola" }, { config, generate });
  assert.equal(result.ok, true);
  assert.equal(result.audit.has_reasoning_content, true);
  assert.equal("reasoningContent" in result, false);
  assert.equal(JSON.stringify(result).includes("razonamiento interno"), false);
});

test("las respuestas que contienen claves privadas se descartan", async () => {
  const { generate } = recorder({
    text: "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----",
  });
  const result = await chatWithModel({ message: "hola" }, { config, generate });
  assert.equal(result.ok, false);
  assert.equal(result.code, "SECRET_MATERIAL");
});

test("una solicitud ya cancelada no llega al proveedor", async () => {
  const { sent, generate } = recorder();
  const controller = new AbortController();
  controller.abort();
  const result = await chatWithModel({ message: "hola", signal: controller.signal }, { config, generate });
  assert.equal(result.ok, false);
  assert.equal(result.status, 499);
  assert.equal(sent.length, 0);
});

test("una respuesta tardía no se acepta si el generador ignora el timeout", async () => {
  const generate = async ({ signal }) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(signal.aborted, true);
    return { text: "llegó demasiado tarde" };
  };
  const result = await chatWithModel(
    { message: "hola" },
    { config: { ...config, timeoutMs: 5 }, generate },
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 504);
  assert.equal(result.code, "MODEL_TIMEOUT");
});

test("una respuesta tardía no se acepta después de cancelar la solicitud", async () => {
  const controller = new AbortController();
  const generate = async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return { text: "respuesta cancelada" };
  };
  setTimeout(() => controller.abort(), 5);
  const result = await chatWithModel(
    { message: "hola", signal: controller.signal },
    { config, generate },
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 499);
  assert.equal(result.code, "MODEL_UPSTREAM_ERROR");
});

test("el modelo clasifica límites del proveedor sin exponer el error remoto", async () => {
  const generate = async () => {
    const error = new Error("provider detail must not be returned");
    error.statusCode = 429;
    throw error;
  };
  const result = await chatWithModel({ message: "hola" }, { config, generate });
  assert.equal(result.ok, false);
  assert.equal(result.code, "MODEL_RATE_LIMITED");
  assert.equal(JSON.stringify(result).includes("provider detail"), false);
});

test("el código del modelo y la memoria no contiene caracteres de control", () => {
  for (const file of ["lib/isabella/model/gateway.ts", "lib/operations/memory.ts"]) {
    // eslint-disable-next-line no-control-regex
    assert.equal(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(readFileSync(file, "utf8")), false, file);
  }
});
