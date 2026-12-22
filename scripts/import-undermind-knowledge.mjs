#!/usr/bin/env node
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
const VERSION = "tamv.undermind.bundle.v1";
const hash = (v) => createHash("sha256").update(v).digest("hex");
const stable = (v) => v === null || typeof v !== "object" ? JSON.stringify(v) : Array.isArray(v) ? "[" + v.map(stable).join(",") + "]" : "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
function parseArgs(argv) {
  const a = { out: "data/research/undermind/imported" };
  for (let i=0; i<argv.length; i++) {
    if (argv[i] === "--input") a.input = argv[++i];
    else if (argv[i] === "--stdin") a.stdin = true;
    else if (argv[i] === "--inbox") a.inbox = argv[++i];
    else if (argv[i] === "--out") a.out = argv[++i];
    else if (argv[i] === "--dry-run") a.dry = true;
    else if (argv[i] === "--help") a.help = true;
    else throw new Error("Unknown argument: " + argv[i]);
  }
  return a;
}
function normalize(r, i) {
  if (!r || typeof r !== "object" || Array.isArray(r)) throw new Error("records[" + i + "] must be an object");
  if (!["workspace","folder","file","deep_search","reference","pdf","note","report","other"].includes(r.kind)) throw new Error("records[" + i + "].kind is not supported");
  const s = r.source && typeof r.source === "object" ? r.source : {};
  const m = r.metadata && typeof r.metadata === "object" ? r.metadata : {};
  const content = r.content == null ? null : String(r.content);
  const rawDoi = m.doi ?? r.doi ?? null;
  const doi = typeof rawDoi === "string" && rawDoi.trim() ? rawDoi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "").toLowerCase() : null;
  const license = m.license ?? r.license ?? null;
  const payload = { kind:r.kind, source:s, metadata:m, content };
  return {
    schemaVersion:VERSION, kind:r.kind,
    source:{ system:s.system ?? "Undermind", workspaceId:s.workspaceId ?? null, workspaceTitle:s.workspaceTitle ?? null, path:s.path ?? null, citeKey:s.citeKey ?? null, id:s.id ?? null, url:s.url ?? null, sourceId:[s.workspaceId,s.path,s.citeKey,s.id].filter(Boolean).join(":") || null },
    metadata:{ title:m.title ?? r.title ?? null, authors:Array.isArray(m.authors)?m.authors:[], year:Number.isInteger(m.year)?m.year:null, doi, url:m.url ?? r.url ?? null, license:typeof license==="string"&&license.trim()?license.trim():null, licenseStatus:license?"declared_unverified":"unknown", language:m.language??null, mimeType:m.mimeType??null, tags:Array.isArray(m.tags)?m.tags:[], status:m.status??r.status??"imported_unverified", fullTextAvailable:m.fullTextAvailable??null },
    content, contentSha256:content===null?null:hash(content), payloadSha256:hash(stable(payload)), importedAt:new Date().toISOString(), duplicateGroup:null, sourceRecordIndex:i,
    verification:{state:"integrity_checked_metadata_unverified",sourceVerified:false,licenseVerified:false,doiVerified:false}
  };
}
async function readStdin() {
  const chunks=[];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}
async function main() {
  const a=parseArgs(process.argv.slice(2));
  if (a.help || (!a.input && !a.stdin)) { console.log("Usage: pnpm undermind:import (--input <bundle.json> | --stdin) [--inbox <directory>] [--out <directory>] [--dry-run]"); if(!a.input && !a.stdin) process.exitCode=a.help?0:2; return; }
  const raw=a.stdin?await readStdin():await readFile(a.input,"utf8"), bundle=JSON.parse(raw);
  if (!bundle || !Array.isArray(bundle.records)) throw new Error("Bundle must contain records[]");
  if (bundle.schemaVersion && bundle.schemaVersion!==VERSION) throw new Error("Unsupported bundle schemaVersion");
  const rows=bundle.records.map(normalize), doiGroups=new Map(), contentGroups=new Map(), seen=new Set(), duplicates=[];
  for (const r of rows) { if(r.metadata.doi) doiGroups.set(r.metadata.doi,[...(doiGroups.get(r.metadata.doi)||[]),r.payloadSha256]); if(r.contentSha256) contentGroups.set(r.contentSha256,[...(contentGroups.get(r.contentSha256)||[]),r.payloadSha256]); }
  for (const r of rows) { const group=seen.has(r.payloadSha256)?"payload:"+r.payloadSha256:r.metadata.doi&&doiGroups.get(r.metadata.doi).length>1?"doi:"+r.metadata.doi:r.contentSha256&&contentGroups.get(r.contentSha256).length>1?"content:"+r.contentSha256:null; r.duplicateGroup=group; seen.add(r.payloadSha256); if(group) duplicates.push({sourceRecordIndex:r.sourceRecordIndex,sourceId:r.source.sourceId,duplicateGroup:group}); }
  const countsByKind={}; for(const r of rows) countsByKind[r.kind]=(countsByKind[r.kind]||0)+1;
  const manifest={schemaVersion:"tamv.undermind.import-manifest.v1",createdAt:new Date().toISOString(),source:bundle.source??{system:"Undermind"},sourceBundleSha256:hash(raw),recordsReceived:rows.length,recordsWritten:rows.length,uniquePayloads:seen.size,duplicateCandidates:duplicates.length,countsByKind,duplicates,verificationPolicy:{hash:"SHA-256",doi:"not externally verified",license:"not legally verified",source:"requires independent comparison"},status:"prepared_not_independently_verified"};
  manifest.outputBundleSha256=hash(stable({manifest,rows}));
  if(a.dry){console.log(JSON.stringify(manifest,null,2));return;}
  if(a.inbox){
    const inboxDir=path.resolve(a.inbox), snapshotPath=path.join(inboxDir,"latest.json"), snapshotTemp=path.join(inboxDir,`latest.${process.pid}.tmp.json`);
    await mkdir(inboxDir,{recursive:true});
    await writeFile(snapshotTemp,JSON.stringify(bundle,null,2)+"\n",{flag:"wx",mode:0o600});
    await rename(snapshotTemp,snapshotPath);
  }
  const dir=path.resolve(a.out); await mkdir(dir,{recursive:true});
  const jp=path.join(dir,"records.jsonl"),mp=path.join(dir,"manifest.json"),jt=jp+".tmp",mt=mp+".tmp";
  await writeFile(jt,rows.map(JSON.stringify).join("\n")+"\n","utf8"); await writeFile(mt,JSON.stringify(manifest,null,2)+"\n","utf8");
  await rename(jt,jp); await rename(mt,mp);
  console.log(JSON.stringify({status:manifest.status,recordsWritten:rows.length,duplicateCandidates:duplicates.length,outDir:dir}));
}
main().catch(e=>{console.error("Undermind import failed closed:",e.message);process.exitCode=1;});
