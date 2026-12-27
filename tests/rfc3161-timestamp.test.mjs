import assert from "node:assert/strict";
import test from "node:test";
import {
  RFC3161_DEFAULT_TSA_URL,
  rfc3161Config,
  rfc3161Status,
  requestTimestamp,
  TimestampError,
  verifyTimestampToken,
} from "../lib/evidence/rfc3161.ts";

test("Configuración TSA valida URL https y raíz opcional", () => {
  const defaults = rfc3161Config({});
  assert.equal(defaults.configured, true);
  assert.equal(defaults.config.tsaUrl, RFC3161_DEFAULT_TSA_URL);

  assert.equal(rfc3161Config({ TAMV_TSA_URL: "http://inseguro.example/tsr" }).configured, false);
  assert.equal(rfc3161Config({ TAMV_TSA_URL: "https://user:pass@tsa.example/tsr" }).configured, false);
  assert.equal(rfc3161Config({ TAMV_TSA_ROOT_PEM: "no-es-certificado" }).configured, false);

  const status = rfc3161Status({});
  assert.equal(status.ready, true);
  assert.equal(status.trustAnchor, "embedded");
});

test("Solicitud TSA rechaza respuestas inválidas y errores HTTP", async () => {
  const fetchInvalid = async () => new Response(new Uint8Array([0x30, 0x00]), { status: 200 });
  await assert.rejects(
    () => requestTimestamp({ data: "evidencia", fetchImpl: fetchInvalid }),
    (error) => error instanceof TimestampError && ["TSA_RESPONSE_INVALID", "TSA_REJECTED"].includes(error.code),
  );

  const fetch500 = async () => new Response("error", { status: 500 });
  await assert.rejects(
    () => requestTimestamp({ data: "evidencia", fetchImpl: fetch500 }),
    (error) => error instanceof TimestampError && error.code === "TSA_HTTP_ERROR",
  );

  const fetchDown = async () => {
    throw new Error("ECONNREFUSED");
  };
  await assert.rejects(
    () => requestTimestamp({ data: "evidencia", fetchImpl: fetchDown }),
    (error) => error instanceof TimestampError && error.code === "TSA_UNREACHABLE",
  );
});

test("Sello de tiempo RFC 3161 real contra TSA pública se emite y se verifica", async (t) => {
  const payload = `anclaje TAMV ${Date.now()}`;
  let anchor;
  try {
    anchor = await requestTimestamp({ data: payload, env: {} });
  } catch (error) {
    if (error instanceof TimestampError && (error.code === "TSA_UNREACHABLE" || error.code === "TSA_HTTP_ERROR")) {
      t.skip(`TSA pública no accesible desde este entorno: ${error.code}`);
      return;
    }
    throw error;
  }

  assert.equal(anchor.standard, "RFC 3161");
  assert.equal(anchor.digestAlgorithm, "sha256");
  assert.match(anchor.token, /^[A-Za-z0-9+/]+=*$/);
  assert.ok(!Number.isNaN(Date.parse(anchor.genTime)));
  assert.equal(anchor.nonce > 0, true);
  assert.equal(anchor.trustAnchor, "embedded");

  const verified = await verifyTimestampToken({ token: anchor.token, data: payload, nonce: anchor.nonce, env: {} });
  assert.equal(verified.signatureValid, true);
  assert.equal(verified.imprintValid, true);
  assert.equal(verified.genTime, anchor.genTime);
  assert.equal(verified.serialNumber, anchor.serialNumber);

  await assert.rejects(
    () => verifyTimestampToken({ token: anchor.token, data: `${payload}-alterado`, env: {} }),
    (error) => error instanceof TimestampError && error.code === "TSA_IMPRINT_MISMATCH",
  );
  await assert.rejects(
    () => verifyTimestampToken({ token: anchor.token, data: payload, nonce: anchor.nonce + 1, env: {} }),
    (error) => error instanceof TimestampError && error.code === "TSA_NONCE_MISMATCH",
  );
});
