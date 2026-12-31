import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { createHypercore } from "../lib/hypercore/core.ts";
import { GovernanceLedger } from "../lib/governance/governance-ledger.ts";
import {
  buildCrownInput,
  createNativeGatewayBridge,
  directiveForCrownVerdict,
  NATIVE_GATEWAY_BRIDGE_VERSION,
  probeNativeGateway,
  toGatewayProblem,
} from "../lib/gateway/native-gateway.ts";

const EVALUATED_AT = "2026-12-31T12:00:00.000Z";
const EXPIRES_AT = "2026-12-31T12:05:00.000Z";
const HC_KEY = "very-long-local-test-token-123456789";

function validRequest(overrides = {}) {
  return {
    operationId: "op-chat-001",
    operationType: "gateway.chat",
    workspace: "F4",
    model: "chat",
    identity: { authenticated: true, principalId: "user:ana", evidenceRef: "session:sess-1" },
    authority: { grants: ["models:invoke"], required: "models:invoke", evidenceRef: "rbac:user:ana" },
    policy: { decision: "allow", ruleId: "egress-f4", evidenceRef: "policy:F4:classification" },
    safety: {
      promptInjectionDetected: false,
      dataClass: "internal",
      maxDataClass: "internal",
      evidenceRef: "scan:req-1",
      analysisText: "Hola, resume este documento interno.",
    },
    validity: { expiresAt: EXPIRES_AT, evidenceRef: "lease:req-1" },
    evaluatedAt: EVALUATED_AT,
    requestDigest: "sha256:" + "a".repeat(64),
    ...overrides,
  };
}

function setup(extra = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "gw-bridge-"));
  const ledger = new GovernanceLedger();
  const hypercore = createHypercore({ apiKey: HC_KEY, ledgerFile: path.join(dir, "hypercore.jsonl") });
  const bridge = createNativeGatewayBridge({
    ledger,
    hypercore,
    hypercoreAuthorization: `Bearer ${HC_KEY}`,
    ...extra,
  });
  return { bridge, ledger, hypercore, dir };
}

test("bridge: ALLOW con 6 factores registra recibo en ledger y verifica HyperCore despues de politica", async () => {
  const { bridge, ledger, hypercore } = setup();
  assert.equal(bridge.version, NATIVE_GATEWAY_BRIDGE_VERSION);
  const res = await bridge.authorize(validRequest());
  assert.equal(res.ok, true);
  assert.equal(res.directive, "allow");
  assert.equal(res.code, "ALLOWED");
  assert.equal(res.httpStatus, 200);
  assert.equal(res.crown.verdict, "ALLOW");
  assert.equal(res.crown.crown_version, "TAMV-CROWN-V2-6F");
  assert.equal(res.crown.missing_factors.length, 0);
  assert.match(res.crown.verdict_digest, /^sha256:[0-9a-f]{64}$/);
  assert.equal(res.decisionRecord.decision, "ALLOW");
  assert.equal(res.decisionRecord.permission_issued, true);
  assert.ok(res.ledgerEvidenceId);
  assert.equal(res.hypercore.verdict, "MECHANICALLY_VERIFIED");
  assert.equal(res.hypercore.receipt.sequence, 1);
  assert.equal(res.hypercore.cacheHit, false);
  assert.equal(ledger.verify(), true);
  assert.equal(bridge.verifyLedger(), true);
  assert.equal(hypercore.health().ledgerSequence, 1);

  const second = await bridge.authorize(validRequest({ operationId: "op-chat-002" }));
  assert.equal(second.ok, true);
  assert.equal(second.hypercore.cacheHit, true);
  assert.equal(second.hypercore.receipt.sequence, 2);
  assert.deepEqual(bridge.stats(), { evaluations: 2, allowed: 2, denied: 0, ledgerReceipts: 2, hypercoreChecks: 2 });
});

test("bridge: sin identidad autenticada o sin autoridad se rechaza fail-closed y no ejecuta HyperCore", async () => {
  const { bridge, hypercore } = setup();
  const anonymous = await bridge.authorize(validRequest({ identity: { authenticated: false } }));
  assert.equal(anonymous.ok, false);
  assert.equal(anonymous.directive, "deny");
  assert.equal(anonymous.code, "POLICY_REJECTED");
  assert.equal(anonymous.httpStatus, 403);
  assert.ok(anonymous.crown.missing_factors.includes("identity"));
  assert.equal(anonymous.decisionRecord.decision, "DENY");
  assert.equal(anonymous.decisionRecord.permission_issued, false);

  const noGrant = await bridge.authorize(validRequest({
    operationId: "op-chat-002",
    authority: { grants: ["tools:invoke"], required: "models:invoke" },
  }));
  assert.equal(noGrant.ok, false);
  assert.ok(noGrant.crown.missing_factors.includes("authority"));

  const deniedPolicy = await bridge.authorize(validRequest({ operationId: "op-chat-003", policy: { decision: "deny" } }));
  assert.ok(deniedPolicy.crown.missing_factors.includes("policy"));

  assert.equal(hypercore.health().ledgerSequence, 0);
  assert.equal(bridge.stats().hypercoreChecks, 0);
});

test("bridge: seguridad bloquea inyeccion y egreso de clase superior; clase invalida es INVALID_DATA_CLASS", async () => {
  const { bridge, hypercore } = setup();
  const inj = await bridge.authorize(validRequest({
    safety: { promptInjectionDetected: true, dataClass: "public", maxDataClass: "public" },
  }));
  assert.equal(inj.ok, false);
  assert.equal(inj.code, "SAFETY_BLOCKED");
  assert.ok(inj.crown.missing_factors.includes("safety"));

  const egress = await bridge.authorize(validRequest({
    safety: { promptInjectionDetected: false, dataClass: "restricted", maxDataClass: "internal" },
  }));
  assert.equal(egress.ok, false);
  assert.equal(egress.code, "SAFETY_BLOCKED");
  assert.equal(egress.httpStatus, 403);

  const tighter = await bridge.authorize(validRequest({
    operationId: "op-tighter",
    safety: { promptInjectionDetected: false, dataClass: "public", maxDataClass: "internal", analysisText: "texto publico" },
  }));
  assert.equal(tighter.ok, true);

  const invalid = await bridge.authorize(validRequest({
    safety: { promptInjectionDetected: false, dataClass: "secreto", maxDataClass: "internal" },
  }));
  assert.equal(invalid.ok, false);
  assert.equal(invalid.code, "INVALID_DATA_CLASS");
  assert.equal(hypercore.health().ledgerSequence, 1); // solo "tighter" llego a HyperCore
});

test("bridge: D2/D3, aprobacion humana, riesgo alto y require_approval escalan sin autorizar", async () => {
  const { bridge, hypercore } = setup();
  const d2 = await bridge.authorize(validRequest({ decisionClass: "D2" }));
  assert.equal(d2.ok, false);
  assert.equal(d2.directive, "escalate");
  assert.equal(d2.code, "HUMAN_APPROVAL_REQUIRED");
  assert.equal(d2.httpStatus, 403);
  assert.equal(d2.crown.verdict, "ESCALATE");
  assert.equal(d2.decisionRecord.decision, "APPROVAL_REQUIRED");
  assert.equal(d2.decisionRecord.requires_human_review, true);

  const highRisk = await bridge.authorize(validRequest({ operationId: "op-risk", risk: "critical" }));
  assert.equal(highRisk.directive, "escalate");
  assert.equal(highRisk.crown.decision_class, "D3");

  const explicit = await bridge.authorize(validRequest({ operationId: "op-ap", requiresHumanApproval: true }));
  assert.equal(explicit.directive, "escalate");

  const policy = await bridge.authorize(validRequest({ operationId: "op-pol", policy: { decision: "require_approval" } }));
  assert.equal(policy.directive, "escalate");
  assert.equal(policy.code, "HUMAN_APPROVAL_REQUIRED");
  assert.equal(hypercore.health().ledgerSequence, 0);
});

test("bridge: validez vencida, reparacion y degradacion se mapean correctamente", async () => {
  const { bridge } = setup();
  const expired = await bridge.authorize(validRequest({ validity: { expiresAt: "2026-12-31T11:59:59.000Z" } }));
  assert.equal(expired.ok, false);
  assert.equal(expired.crown.verdict, "REJECT");
  assert.ok(expired.crown.missing_factors.includes("validity"));

  const repair = await bridge.authorize(validRequest({ operationId: "op-rep", repairableDefects: ["firma faltante"] }));
  assert.equal(repair.ok, false);
  assert.equal(repair.directive, "repair");
  assert.equal(repair.code, "REPAIR_REQUIRED");
  assert.equal(repair.httpStatus, 400);
  assert.equal(repair.decisionRecord.decision, "MODIFY");

  const degrade = await bridge.authorize(validRequest({ operationId: "op-deg", degradedScope: "solo lectura" }));
  assert.equal(degrade.ok, false);
  assert.equal(degrade.directive, "degrade");
  assert.equal(degrade.code, "DEGRADED_SCOPE_REQUIRED");
  assert.equal(degrade.httpStatus, 403);
});

test("bridge: fallo de ledger es fail-closed y fallo de HyperCore bloquea la autorizacion", async () => {
  const failingLedger = { recordDecision() { throw new Error("disk full"); } };
  const dir = mkdtempSync(path.join(os.tmpdir(), "gw-bridge-"));
  const hypercore = createHypercore({ apiKey: HC_KEY, ledgerFile: path.join(dir, "hc.jsonl") });
  const bridge = createNativeGatewayBridge({ ledger: failingLedger, hypercore, hypercoreAuthorization: `Bearer ${HC_KEY}` });
  const res = await bridge.authorize(validRequest());
  assert.equal(res.ok, false);
  assert.equal(res.code, "EVIDENCE_UNAVAILABLE");
  assert.equal(res.httpStatus, 503);
  assert.equal(res.ledgerEvidenceId, null);
  assert.equal(res.hypercore, null);
  assert.equal(hypercore.health().ledgerSequence, 0);

  const bad = createNativeGatewayBridge({
    ledger: new GovernanceLedger(),
    hypercore,
    hypercoreAuthorization: "Bearer wrong-token",
  });
  const failed = await bad.authorize(validRequest());
  assert.equal(failed.ok, false);
  assert.equal(failed.directive, "deny");
  assert.equal(failed.code, "HYPERCORE_AUTH_REQUIRED");
  assert.equal(failed.httpStatus, 401);
  assert.equal(failed.hypercore, null);
  assert.equal(bad.stats().allowed, 0);
});

test("bridge: solicitud invalida devuelve INVALID_REQUEST sin lanzar y toGatewayProblem es seguro", async () => {
  const { bridge } = setup();
  const broken = await bridge.authorize({ operationId: "op-bad", requestDigest: "x" });
  assert.equal(broken.ok, false);
  assert.equal(broken.code, "INVALID_REQUEST");
  assert.equal(broken.httpStatus, 400);
  assert.equal(broken.crown, null);

  const res = await bridge.authorize(validRequest({
    operationId: "op-prob",
    safety: { promptInjectionDetected: true, dataClass: "public", maxDataClass: "public" },
  }));
  const problem = toGatewayProblem(res, "req-42");
  assert.equal(problem.title, "SAFETY_BLOCKED");
  assert.equal(problem.status, 403);
  assert.equal(problem.request_id, "req-42");
  assert.match(problem.crown_digest, /^sha256:[0-9a-f]{64}$/);
  assert.equal(typeof problem.detail, "string");
  assert.equal("request_id" in toGatewayProblem(res), false);
  assert.equal(directiveForCrownVerdict("ALLOW"), "allow");
  assert.equal(directiveForCrownVerdict("REJECT"), "deny");
});

test("bridge: buildCrownInput deriva factores y digest de politica deterministas", () => {
  const req = validRequest();
  const a = buildCrownInput(req, EVALUATED_AT);
  const b = buildCrownInput(req, EVALUATED_AT);
  assert.deepEqual(a, b);
  assert.match(a.policyDigest, /^sha256:[0-9a-f]{64}$/);
  assert.equal(a.input.factors.safety.present, true);
  assert.equal(a.input.factors.validity.present, true);
  assert.equal(a.input.decision_class, "D1");
  const noRefs = buildCrownInput(validRequest({
    identity: { authenticated: true, principalId: "user:ana" },
    authority: { grants: ["models:invoke"], required: "models:invoke" },
    policy: { decision: "allow" },
    safety: { promptInjectionDetected: false, dataClass: "internal", maxDataClass: "internal" },
    validity: { expiresAt: EXPIRES_AT },
  }), EVALUATED_AT);
  for (const name of ["identity", "authority", "policy", "evidence", "safety", "validity"]) {
    assert.ok(noRefs.input.factors[name].evidence_ref.startsWith("gateway:op-chat-001:"), name);
  }
});

test("gateway: contenedor y documentacion apuntan al runtime Python y no a gateway.mjs", () => {
  const dockerfile = readFileSync(new URL("../services/tamv-gateway-fusion/node/Dockerfile", import.meta.url), "utf8");
  const compose = readFileSync(new URL("../services/tamv-gateway-fusion/node/docker-compose.yml", import.meta.url), "utf8");
  const readme = readFileSync(new URL("../services/tamv-gateway-fusion/README.txt", import.meta.url), "utf8");
  assert.match(dockerfile, /tamv_gateway_server\.py/);
  assert.doesNotMatch(dockerfile, /gateway\.mjs/);
  assert.match(dockerfile, /HEALTHCHECK/);
  assert.match(dockerfile, /USER 10001/);
  assert.match(compose, /context: \.\./);
  assert.match(compose, /dockerfile: node\/Dockerfile/);
  assert.match(compose, /127\.0\.0\.1:8787:8787/);
  assert.match(compose, /no-new-privileges:true/);
  assert.doesNotMatch(compose, /gateway\.mjs/);
  assert.match(readme, /tamv_gateway_server\.py/);
  assert.doesNotMatch(readme, /57\/57/);
});

test("probeNativeGateway: listo, no listo, timeout y URL invalida sin credenciales", async () => {
  const calls = [];
  const readyFetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify({ status: "ready", service: "tamv-gateway", issues: [] }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  };
  const ok = await probeNativeGateway("https://gw.example/", { fetchImpl: readyFetch });
  assert.equal(ok.reachable, true);
  assert.equal(ok.ready, true);
  assert.equal(ok.status, 200);
  assert.equal(ok.service, "tamv-gateway");
  assert.equal(ok.error, null);
  assert.equal(calls[0].url, "https://gw.example/readyz");
  assert.equal(calls[0].init.method, "GET");
  assert.equal("Authorization" in calls[0].init.headers, false);
  assert.equal(calls[0].init.redirect, "manual");

  const notReady = await probeNativeGateway("https://gw.example", {
    fetchImpl: async () => new Response(JSON.stringify({ status: "not_ready", service: "tamv-gateway", issues: ["audit_chain_integrity"] }), { status: 503 }),
  });
  assert.equal(notReady.reachable, true);
  assert.equal(notReady.ready, false);
  assert.equal(notReady.status, 503);
  assert.equal(notReady.error, "audit_chain_integrity");

  const timeout = await probeNativeGateway("https://gw.example", {
    timeoutMs: 100,
    fetchImpl: async () => { const e = new Error("aborted"); e.name = "AbortError"; throw e; },
  });
  assert.equal(timeout.reachable, false);
  assert.equal(timeout.error, "TIMEOUT");

  const down = await probeNativeGateway("https://gw.example", {
    fetchImpl: async () => { throw new Error("ECONNREFUSED"); },
  });
  assert.equal(down.reachable, false);
  assert.equal(down.error, "UNREACHABLE");

  const invalid = await probeNativeGateway("ftp://gw.example");
  assert.equal(invalid.reachable, false);
  assert.equal(invalid.error, "INVALID_URL");
});
