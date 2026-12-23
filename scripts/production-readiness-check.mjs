import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredMigrations = [
  "migrations/0061_bookpi_evidence_graph.sql",
  "migrations/0062_creator_governance_records.sql",
  "migrations/0063_haal_journal_entries.sql",
  "migrations/0064_isabella_mission_store.sql",
];
const requiredFiles = [
  "app/api/v1/isabella/[...path]/route.ts",
  "lib/isabella/api.ts",
  "lib/isabella/haal/core.ts",
  "lib/isabella/mission-store.ts",
  "app/api/v1/trki/contract/route.ts",
  "app/api/v1/isabella/ihdr/contract/route.ts",
  "app/api/v1/isabella/isrk/status/route.ts",
  "public/openapi.yaml",
];
const requiredEnvNames = [
  "DATABASE_URL (o POSTGRES_URL/SUPABASE_DB_URL)",
  "ISABELLA_HYPERCORE_API_KEY",
  "HAAL_POLICY_KEY o ISRK_SCL_SECRET",
  "ISRK_RUNTIME_ID",
  "ISRK_FEDERATION",
];

const checks = [];
for (const f of requiredMigrations) checks.push({type:"migration", item:f, ok: fs.existsSync(path.join(root,f))});
for (const f of requiredFiles) checks.push({type:"file", item:f, ok: fs.existsSync(path.join(root,f))});
const openapi = fs.readFileSync(path.join(root,"public/openapi.yaml"),"utf8");
for (const p of ["/api/v1/isabella/status","/api/v1/isabella/haal/contract","/api/v1/trki/contract","/api/v1/isabella/ihdr/contract","/api/v1/isabella/isrk/status"]) {
  checks.push({type:"openapi", item:p, ok: openapi.includes(p+":")});
}
const evidence = ["evidence/isrk/phase1d-no-coordinator.json","evidence/isrk/phase4-ssac-simulation-matrix.json"].map(f=>({type:"evidence", item:f, ok: fs.existsSync(path.join(root,f))}));
checks.push(...evidence);

const summary = {
  schema:"tamv.production.readiness.v1",
  generatedAt:new Date().toISOString(),
  ok: checks.every(c=>c.ok),
  checks,
  missing: checks.filter(c=>!c.ok),
  envExpected: requiredEnvNames,
  note:"Chequeo local de preparación. No valida secretos reales, DB real, deploy Vercel ni SSAC real."
};
fs.mkdirSync(path.join(root,"evidence"),{recursive:true});
fs.writeFileSync(path.join(root,"evidence/production-readiness.json"), JSON.stringify(summary,null,2)+"\n","utf8");
console.log(JSON.stringify({ok:summary.ok, missing:summary.missing.length}));
if(!summary.ok) process.exit(1);
