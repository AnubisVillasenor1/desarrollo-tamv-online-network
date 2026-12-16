import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const read = (path) => readFileSync(resolve(process.cwd(), path), "utf8");
const gate = read("app/api/v1/governance/muo-tamv/route.ts");
const chat = read("app/api/isabella/chat/route.ts");
const consent = read("app/api/v1/governance/muo-tamv/consent/route.ts");
const consoleUi = read("components/isabella/isabella-console.tsx");
const migration = read("migrations/0045_muo_tamv_runtime.sql");

test("authenticated Isabella chat passes through M.U.O. before the model runtime", () => {
  assert.match(chat, /MUO_POLICY_CONSENT_REQUIRED/);
  assert.match(chat, /evidenceRefs: \[\`account-policy-consent:\$\{consent\.id\}\`\]/);
  assert.ok(
    chat.indexOf("await adjudicateMuoTamv(gateRequest)") <
      chat.indexOf("const upstream = await handleIsabellaRequest"),
    "M.U.O. adjudication must precede the model runtime call",
  );
  assert.match(chat, /muo: \{/);
});

test("M.U.O. resolves consent evidence and validates BookPI before appending", () => {
  assert.match(gate, /bookpi_validate_actor_chain/);
  assert.match(gate, /account-policy-consent:/);
  assert.match(gate, /IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST/);
  assert.match(gate, /INSERT INTO public\.bookpi_events/);
  assert.match(gate, /INSERT INTO public\.muo_tamv_decisions/);
  assert.match(migration, /request_digest TEXT NOT NULL/);
  assert.match(migration, /BEFORE UPDATE OR DELETE/);
  assert.match(migration, /BEFORE TRUNCATE/);
  assert.match(consent, /policyVersion: z\.string\(\)\.trim\(\)\.min\(1\)/);
});

test("M.U.O. chat gate has no permissive bypass for missing operator configuration", () => {
  assert.match(chat, /memberScopes\.has\("draft"\)/);
  assert.match(chat, /La compuerta M\.U\.O\.-TAMV no está configurada/);
  assert.match(gate, /MUO_PRODUCTION_REQUIRES_SHARED_POSTGRES_BOOKPI|MUO_AUDIT_CONFIGURATION_REQUIRED/);
});

test("Isabella console offers an explicit versioned consent flow instead of bypassing the gate", () => {
  assert.match(consoleUi, /MUO_POLICY_CONSENT_REQUIRED/);
  assert.match(consoleUi, /fetch\("\/api\/v1\/governance\/muo-tamv\/consent"/);
  assert.match(consoleUi, /Consentimiento M\.U\.O\.-TAMV requerido/);
  assert.match(consoleUi, /La aceptación no concede permisos para ejecutar herramientas/);
});
