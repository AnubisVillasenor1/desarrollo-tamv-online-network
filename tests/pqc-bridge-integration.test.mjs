import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const route = readFileSync("app/api/v1/security/pqc/status/route.ts", "utf8");
const envExample = readFileSync(".env.example", "utf8");
const api = readFileSync("security/pqc-bridge/src/api.py", "utf8");
const cryptoReference = readFileSync("security/pqc-bridge/src/tamv_pqc_ref.py", "utf8");

test("web bridge endpoint is status-only and production remains denied", () => {
  assert.match(route, /GET\(request: Request\)/);
  assert.match(route, /TAMV_PQC_BRIDGE_ALLOWED_HOSTS/);
  assert.match(route, /redirect: "error"/);
  assert.match(route, /AbortSignal\.timeout\(3_000\)/);
  assert.match(route, /productionReady: false/);
  assert.match(route, /productionOperationsEnabled: false/);
  assert.doesNotMatch(route, /POST\(|hybridSeal|hybridOpen|privateKey/);
});

test("bridge credentials and allowed hosts are server-only example entries", () => {
  for (const key of ["TAMV_PQC_BRIDGE_URL", "TAMV_PQC_BRIDGE_API_TOKEN", "TAMV_PQC_BRIDGE_ALLOWED_HOSTS"]) {
    assert.match(envExample, new RegExp("^" + key + "=", "m"));
  }
  const forbiddenClientTokenName = "NEXT_PUBLIC_" + "TAMV_PQC_BRIDGE_API_TOKEN";
  assert.doesNotMatch(envExample, new RegExp("^" + forbiddenClientTokenName + "=", "m"));
});

test("API never accepts client-supplied source URL and always blocks production readiness", () => {
  assert.match(api, /SOURCE_NOT_ALLOWLISTED/);
  assert.match(api, /PQC_RESEARCH_ONLY_MODE_REQUIRED/);
  assert.match(api, /"productionReady": False/);
  assert.match(api, /"productionOperationsEnabled": False/);
});

test("reference crypto has an explicit environment fail-closed gate", () => {
  assert.match(cryptoReference, /PQC_PRODUCTION_BACKEND_UNAVAILABLE/);
  assert.match(cryptoReference, /NODE_ENV/);
  assert.match(cryptoReference, /TAMV_RUNTIME_ENV/);
});
