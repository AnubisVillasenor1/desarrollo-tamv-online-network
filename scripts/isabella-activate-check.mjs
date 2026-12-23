#!/usr/bin/env node
import { resolveDatabaseUrl } from "../lib/db/database-url.ts";

const env = process.env;
const dbUrl = resolveDatabaseUrl(env);
const checks = [
  ["DATABASE_URL/POSTGRES_URL/SUPABASE_DB_URL", Boolean(dbUrl)],
  ["HAAL_POLICY_KEY (>=32 chars)", Boolean(env.HAAL_POLICY_KEY && env.HAAL_POLICY_KEY.length >= 32)],
  ["ISABELLA_HYPERCORE_API_KEY (>=24 chars)", Boolean(env.ISABELLA_HYPERCORE_API_KEY && env.ISABELLA_HYPERCORE_API_KEY.length >= 24)],
  ["ISABELLA_MISSION_STORE_MODE", (env.ISABELLA_MISSION_STORE_MODE ?? "file")],
  ["TAMV_EVIDENCE_GRAPH_STORE_MODE", (env.TAMV_EVIDENCE_GRAPH_STORE_MODE ?? "file")],
  ["TAMV_CREATOR_GOVERNANCE_STORE_MODE", (env.TAMV_CREATOR_GOVERNANCE_STORE_MODE ?? "file")],
  ["LATIDO_G_WEBHOOK_URL (optional)", Boolean(env.LATIDO_G_WEBHOOK_URL?.trim())],
  ["ISABELLA_MODEL_ENDPOINT (optional, fail-closed if absent)", Boolean(env.ISABELLA_MODEL_ENDPOINT?.trim())],
];

let missing = 0;
console.log("TAMV Isabella activation check (declarative, no secrets printed)");
for (const [name, ok] of checks) {
  const pass = typeof ok === "string" ? true : ok;
  if (!pass) missing++;
  console.log(`${pass ? "OK" : "MISSING"}  ${name}${typeof ok === "string" ? `=${ok}` : ""}`);
}
console.log("");
console.log("Next operational steps:");
console.log("- pnpm db:migrate          (plan)");
console.log("- pnpm db:migrate --apply --plan-digest <digest>  (apply, requires DATABASE_URL)");
console.log("- Configure Vercel env vars for team/project (Real del Monte / tamv-online-open-source)");
console.log("- Smoke test: GET /api/v1/isabella/status, /api/health/ready, /api/v1/isabella/haal/contract");
console.log(`Result: ${missing === 0 ? "READY_FOR_DB_MIGRATION/DEPLOY_CHECKS" : `MISSING_${missing}_REQUIRED_ITEMS`}`);
process.exit(missing === 0 ? 0 : 2);
