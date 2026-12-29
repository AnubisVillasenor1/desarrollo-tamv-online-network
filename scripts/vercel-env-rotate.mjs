import crypto from "node:crypto";

const API = "https://api.vercel.com";

function arg(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
function has(name) { return process.argv.includes(name); }

const token = process.env.VERCEL_TOKEN;
const projectId = process.env.VERCEL_PROJECT_ID || process.env.VERCEL_PROJECT;
const teamId = process.env.VERCEL_TEAM_ID;
const execute = has("--execute");
const only = arg("--only")?.split(",").map(s=>s.trim()).filter(Boolean);

if (!token || !projectId) {
  console.error("BLOCKED: requiere VERCEL_TOKEN y VERCEL_PROJECT_ID en entorno (no imprimir valores).");
  process.exit(2);
}

const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
const teamQ = teamId ? `?teamId=${encodeURIComponent(teamId)}` : "";
const teamQ2 = teamId ? `${teamQ}&` : "?";

async function api(path, init={}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...headers, ...(init.headers||{}) } });
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) throw new Error(`VERCEL_API_${res.status}:${data?.error?.code || data?.error?.message || "request_failed"}`);
  return data;
}

function isGeneratable(name) {
  return /(^|_)(SECRET|TOKEN|KEY|SALT|NONCE|PASSWORD|SESSION)($|_)/i.test(name)
    && !/^(DATABASE_URL|POSTGRES_|STRIPE_|GOOGLE_|GITHUB_|VERCEL_|RESEND_|SMTP_|UPSTASH_|SUPABASE_|OPENAI_|ANTHROPIC_|AWS_|AZURE_)/i.test(name);
}

function genValue(name) {
  // 32 bytes base64url; no value is printed
  return crypto.randomBytes(32).toString("base64url");
}

async function main() {
  const envs = await api(`/v9/projects/${encodeURIComponent(projectId)}/env${teamQ}`);
  const items = (envs?.envs || []).filter(e => e && e.key && e.type !== "system");
  const selected = items.filter(e => !only || only.includes(e.key));

  const plan = selected.map(e => ({
    key: e.key,
    id: e.id,
    target: e.target,
    gitBranch: e.gitBranch || null,
    action: isGeneratable(e.key) ? "rotate_generated" : "manual_required",
    reason: isGeneratable(e.key)
      ? "valor interno generable (aleatorio) - requiere redeploy para tomar efecto"
      : "credencial externa/proveedor o no generable automaticamente; rotar en proveedor y actualizar manualmente",
  }));

  console.log(JSON.stringify({
    ok: true,
    mode: execute ? "execute" : "dry-run",
    projectId,
    teamScoped: Boolean(teamId),
    total: items.length,
    selected: plan.length,
    rotateGenerated: plan.filter(p=>p.action==="rotate_generated").length,
    manualRequired: plan.filter(p=>p.action==="manual_required").length,
    plan: plan.map(({key,action,target,gitBranch,reason})=>({key,action,target,gitBranch,reason})),
  }, null, 2));

  if (!execute) return;

  let rotated = 0;
  for (const p of plan) {
    if (p.action !== "rotate_generated") continue;
    const value = genValue(p.key);
    await api(`/v9/projects/${encodeURIComponent(projectId)}/env/${encodeURIComponent(p.id)}${teamQ2}upsert=true`, {
      method: "PATCH",
      body: JSON.stringify({ value }),
    });
    rotated++;
  }
  console.log(JSON.stringify({ ok: true, executed: true, rotated, note: "No se imprimieron valores. Redeploy requerido para aplicar." }));
}

main().catch((e) => {
  console.error("BLOCKED:", e.message || "error");
  process.exit(1);
});
