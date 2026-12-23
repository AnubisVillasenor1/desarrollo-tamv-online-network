import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function parseRis(text, sourceName) {
  const records = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.startsWith("TY  -")) cur = { TY: line.slice(6).trim(), _src: sourceName };
    else if (line.startsWith("ER  -")) { if (cur) records.push(cur); cur = null; }
    else if (line.length > 5 && line.slice(2,5) === "  -") {
      const k = line.slice(0,2); const v = line.slice(6).trim();
      if (!cur) continue;
      if (cur[k] === undefined) cur[k] = v;
      else if (Array.isArray(cur[k])) cur[k].push(v);
      else cur[k] = [cur[k], v];
    }
  }
  return records;
}
function normTitle(t){ return String(t||"").replace(/\s+/g," ").trim(); }
function isGeneric(t){
  const tl=t.toLowerCase().trim();
  if(!tl) return true;
  if(tl.startsWith("grabaci")) return true;
  if(/^\d+$/.test(tl)) return true;
  return ["certificados","mi bloc de notas","proyecto","appinfo","perfecto","perfect1","yoyo","plpl","oooo","desktop","intro","readme.md","readme","chatmessage","unodos","6228","6f592572"].includes(tl);
}
function isRealSecretTitle(t){
  const tl=t.toLowerCase().trim();
  if(tl==="githubtoken") return true;
  if(tl.startsWith("2fa_export")) return true;
  if(tl.includes("webhook secret")) return true;
  if(/\bwsec\b/.test(tl)) return true;
  return false;
}
function classify(title){
  const tl=title.toLowerCase();
  if(isRealSecretTitle(title)) return {domain:"ops", sensitivity:"secret-candidate", resolution:"rejected", redact:true};
  if(isGeneric(title)) return {domain:"unknown", sensitivity:"internal", resolution:"rejected", redact:false};
  const academic = ["cryptograph","key-encapsulation","post-quantum","tls","ssh","intellectual property","benchmarking","accumulators","revocation","licensing","agreement","trade secret","secreto empresarial","secreto industrial","propiedad industrial","ley de secretos"].some(x=>tl.includes(x));
  if(academic){
    if(["secreto empresarial","secreto industrial","propiedad industrial","ley de secretos","licensing","agreement","trade secret"].some(x=>tl.includes(x))) return {domain:"legal", sensitivity:"internal", resolution:"hold", redact:false};
    return {domain:"governance", sensitivity:"internal", resolution:"hold", redact:false};
  }
  let domain="unknown";
  if(["isabella","isa-api","latido","cognitive","ai","gpt","moe"].some(x=>tl.includes(x))) domain="isabella";
  if(["govern","soberan","constituci","jurisd","oficio","convocatoria","polic","msr","blockchain","ledger"].some(x=>tl.includes(x))) domain = domain==="unknown"?"governance":domain;
  if(["dreamspace","xr","metaverso","4d","webxr"].some(x=>tl.includes(x))) domain="xr";
  if(["deploy","despliegue","manual de produccion","frontendproduccion","webhook","github","infra"].some(x=>tl.includes(x))) domain="deploy";
  if(["readme","documentaci","manual","libro","genesis","biografia","ep�logo","edicion","blueprint","analisis","informe","resumen ejecutivo"].some(x=>tl.includes(x))) domain = domain==="unknown"?"docs":domain;
  if(["tamv","civilizatorio","omniverse","ecosistema"].some(x=>tl.includes(x))) domain = domain==="unknown"?"platform":domain;
  if(["certificado","oficio","convocatoria","legal"].some(x=>tl.includes(x))) domain="legal";
  let sensitivity="internal";
  if(["certificado","oficio","cv","biografia"].some(x=>tl.includes(x))) sensitivity="restricted";
  return {domain, sensitivity, resolution:"hold", redact:false};
}
function sha(s){ return crypto.createHash("sha256").update(s).digest("hex"); }

const args = process.argv.slice(2);
if(args.length < 2){
  console.error("Usage: node scripts/ingest-ris-manifest.mjs <out-dir> <input1.ris> [input2.ris ...]");
  process.exit(2);
}
const outDir = path.resolve(args[0]);
const inputs = args.slice(1).map(p=>path.resolve(p));
const rows=[];
for(const input of inputs){
  const text = fs.readFileSync(input,"utf8");
  const recs = parseRis(text, path.basename(input));
  for(const r of recs){
    const titleRaw0 = normTitle(r.TI);
    const c = classify(titleRaw0);
    const titleRaw = c.redact ? "[REDACTED-SENSITIVE]" : titleRaw0;
    const titleNorm = c.redact ? "redacted sensitive" : titleRaw.toLowerCase().replace(/[^a-z0-9\u00C0-\u017F ]+/g," ").replace(/\s+/g," ").trim();
    const authors = Array.isArray(r.AU) ? r.AU : (r.AU ? [r.AU] : []);
    rows.push({
      schema:"tamv.ingest.item.v1",
      source_manifest: path.basename(input),
      source_id:"sha256:"+sha(JSON.stringify({ti:titleRaw0,au:authors,ty:r.TY||"JOUR"})),
      title_raw:titleRaw,
      title_norm:titleNorm,
      authors,
      kind:"unknown",
      domain:c.domain,
      sensitivity:c.sensitivity,
      resolution:c.resolution,
      source_ref:{type:"none",value:""},
      dedupe_key: sha((titleRaw0.toLowerCase().trim()+"|"+c.domain)).slice(0,16),
      ...(c.redact?{notes:"Título original omitido por sensibilidad potencial (credencial/token/export)."}:{})
    });
  }
}
const seen=new Map();
for(const r of rows){
  const k=r.title_norm+"|"+r.title_raw.toLowerCase();
  if(seen.has(k)){ r.resolution="duplicate"; r.duplicate_of=seen.get(k); }
  else { seen.set(k, r.source_id); }
}
for(const r of rows){ if(r.title_raw==="[REDACTED-SENSITIVE]") { r.resolution="rejected"; r.sensitivity="secret-candidate"; } }

fs.mkdirSync(outDir,{recursive:true});
const jsonl = rows.map(r=>JSON.stringify(r)).join("\n")+"\n";
fs.writeFileSync(path.join(outDir,"export-3-4.normalized.jsonl"), jsonl, "utf8");
const count = (arr,fn)=>arr.reduce((m,x)=>{const k=fn(x); m[k]=(m[k]||0)+1; return m;},{});
const summary = {
  schema:"tamv.ingest.summary.v1",
  generated_at:new Date().toISOString(),
  sources: inputs.map(p=>path.basename(p)),
  total_records: rows.length,
  by_resolution: count(rows,r=>r.resolution),
  by_domain: count(rows,r=>r.domain),
  by_sensitivity: count(rows,r=>r.sensitivity),
  notes:[
    "RIS sin metadatos suficientes (solo TY/TI/AU). No ingerir a RAG productivo sin resolver fuente real.",
    "Items secret-candidate/redacted no deben indexarse ni exponerse; títulos sensibles redactados en el manifest.",
    "Clasificación heurística por título (primera pasada). Requiere revisión humana y resolución de fuente.",
  ]
};
fs.writeFileSync(path.join(outDir,"export-3-4.summary.json"), JSON.stringify(summary,null,2)+"\n","utf8");
console.log(JSON.stringify(summary));
