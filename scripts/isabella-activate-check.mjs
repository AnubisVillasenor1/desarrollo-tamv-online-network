#!/usr/bin/env node
import { resolveDatabaseUrl } from "../lib/db/database-url.ts";
import { externalInferenceConfigured } from "../lib/api/capabilities.ts";
import { loadModelConfig } from "../lib/isabella/model/config.ts";

const env = process.env;
const dbUrl = resolveDatabaseUrl(env);
const modelConfig = loadModelConfig(env);
const evidenceStore = (env.TAMV_EVIDENCE_GRAPH_STORE ?? "file").trim().toLowerCase();
const creatorStore = (env.TAMV_CREATOR_GOVERNANCE_STORE ?? "file").trim().toLowerCase();
const latidoUrl = Boolean(env.LATIDO_G_URL?.trim());
const latidoToken = Boolean(env.LATIDO_G_TOKEN && env.LATIDO_G_TOKEN.length >= 32);
const validStore = (value) => value === "file" || value === "db";
const gatewayCredential = externalInferenceConfigured(env);
const longEnough = (name, min) => Boolean(env[name] && env[name].trim().length >= min);
const checks = [
  { name: "AI_GATEWAY_API_KEY o VERCEL_OIDC_TOKEN (inferencia externa de /api/assistant y /api/isabella/chat)", ok: gatewayCredential, required: true },
  { name: "TAMV_INTERNAL_API_TOKEN (>=32 chars; sin él /api/isabella/chat responde 503)", ok: longEnough("TAMV_INTERNAL_API_TOKEN", 32), required: true },
  { name: "BETTER_AUTH_SECRET (>=32 chars; sin sesión no hay consola)", ok: longEnough("BETTER_AUTH_SECRET", 32), required: true },
  { name: "RESEND_API_KEY + AUTH_EMAIL_FROM (sin correo nadie verifica su cuenta ni entra)", ok: longEnough("RESEND_API_KEY", 8) && (longEnough("AUTH_EMAIL_FROM", 5) || longEnough("RESEND_EMAIL_DOMAIN", 4)), required: true },
  { name: "DATABASE_URL/POSTGRES_URL/SUPABASE_DB_URL", ok: Boolean(dbUrl), required: true },
  { name: "HAAL_POLICY_KEY (>=32 chars)", ok: Boolean(env.HAAL_POLICY_KEY && env.HAAL_POLICY_KEY.length >= 32), required: true },
  { name: "ISABELLA_HYPERCORE_API_KEY (>=24 chars)", ok: Boolean(env.ISABELLA_HYPERCORE_API_KEY && env.ISABELLA_HYPERCORE_API_KEY.length >= 24), required: true },
  { name: "TAMV_EVIDENCE_GRAPH_STORE (file|db)", ok: validStore(evidenceStore), value: evidenceStore, required: true },
  { name: "TAMV_CREATOR_GOVERNANCE_STORE (file|db)", ok: validStore(creatorStore), value: creatorStore, required: true },
  { name: "LATIDO_G_URL + LATIDO_G_TOKEN (token >=32 chars)", ok: latidoUrl && latidoToken, required: false, optionalLabel: "optional integration" },
  { name: "TAMV_ISABELLA_MODEL (valid provider/model config)", ok: modelConfig.ok, value: modelConfig.ok ? modelConfig.config.model : "invalid", required: true, optionalLabel: "valid config does not prove inference" },
];

let missing = 0;
console.log("TAMV Isabella activation check (configuration only; no secrets printed)");
for (const check of checks) {
  const status = check.ok ? "OK" : check.required ? "MISSING" : "OPTIONAL";
  if (check.required && !check.ok) missing += 1;
  console.log(`${status.padEnd(8)} ${check.name}${check.value ? `=${check.value}` : ""}${check.optionalLabel ? ` [${check.optionalLabel}]` : ""}`);
}
if ((evidenceStore === "db" || creatorStore === "db") && !dbUrl) {
  console.error("INVALID  A store is set to db but no database URL is configured.");
  missing += 1;
}

if (process.argv.includes("--live")) {
  console.log("");
  if (!gatewayCredential || !modelConfig.ok) {
    console.log("LIVE     omitido: falta credencial de AI Gateway o la configuración del modelo es inválida.");
    missing += 1;
  } else {
    // Una llamada real y mínima (máx. 16 tokens de salida): prueba la credencial, no la simula.
    const { generateText, gateway } = await import("ai");
    const started = performance.now();
    try {
      const result = await generateText({
        model: gateway(modelConfig.config.model),
        prompt: "Responde solo con la palabra: lista",
        maxOutputTokens: 16,
        abortSignal: AbortSignal.timeout(30_000),
      });
      console.log(`LIVE     OK modelo=${modelConfig.config.model} ${Math.round(performance.now() - started)} ms respuesta=${JSON.stringify(result.text.slice(0, 40))}`);
    } catch (error) {
      console.log(`LIVE     FALLA ${error?.name ?? "Error"}: ${String(error?.message ?? error).slice(0, 160)}`);
      missing += 1;
    }
  }
}

console.log("");
console.log("Next operational steps:");
console.log("- pnpm db:migrate          (plan only)");
console.log("- pnpm db:migrate --apply --plan-digest <digest>  (apply only after ledger/hash review)");
console.log("- Con --live (pnpm isabella:activate:check -- --live) se hace UNA llamada real y mínima al modelo para probar la credencial.");
console.log("- Verify Vercel team tamv-online-network and the exact project tamv-online-open-science before changing production settings.");
console.log("- Run health/readiness and Isabella endpoint smoke tests against the deployed URL.");
console.log("Sin --live este script no verifica inferencia; en ningún caso verifica conectividad de la base ni el enlace con Vercel.");
console.log(`Result: ${missing === 0 ? "CONFIGURATION_CHECKS_PASSED_NOT_PRODUCTION_VERIFIED" : `MISSING_OR_INVALID_${missing}_REQUIRED_ITEMS`}`);
process.exit(missing === 0 ? 0 : 2);
