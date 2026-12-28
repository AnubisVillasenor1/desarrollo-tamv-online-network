import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export class DomainError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
const digest = x => crypto.createHash('sha256').update(x).digest('hex');
const stable = value => JSON.stringify(value);
export function verifyLedger(file) {
  if (!fs.existsSync(file)) return {count:0, hash:'GENESIS'};
  let prior='GENESIS', count=0;
  for (const line of fs.readFileSync(file,'utf8').split('\n').filter(Boolean)) {
    let entry; try { entry=JSON.parse(line); } catch { throw new Error('AUDIT_LEDGER_CORRUPT'); }
    if (entry.seq !== count+1 || entry.previousHash !== prior) throw new Error('AUDIT_LEDGER_CORRUPT');
    const {hash,...fields}=entry;
    if (digest(stable(fields)) !== hash) throw new Error('AUDIT_LEDGER_CORRUPT');
    prior=hash; count++;
  }
  return {count,hash:prior};
}
export function createCore({apiKey,ledgerFile,policyVersion='policy-v1', maxActive=4, cacheLimit=128, clock=()=>Date.now()}={}) {
  if (!apiKey || apiKey.length<24) throw new Error('HYPERCORE_API_KEY must contain at least 24 characters');
  fs.mkdirSync(path.dirname(ledgerFile),{recursive:true});
  let chain=verifyLedger(ledgerFile);
  let active=0; const cache=new Map(); const metrics={requests:0,hits:0,rejected:0};
  function authenticate(value) {
    const candidate=typeof value==='string' && value.startsWith('Bearer ') ? value.slice(7) : '';
    const a=Buffer.from(candidate),b=Buffer.from(apiKey);
    if (a.length!==b.length || !crypto.timingSafeEqual(a,b)) throw new DomainError(401,'AUTH_REQUIRED');
    return {tenant:'local',scopes:['text:analyze']};
  }
  function inputPolicy(body,principal) {
    if (!principal.scopes.includes('text:analyze')) throw new DomainError(403,'POLICY_DENIED');
    if (!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).some(x=>!['text','deadlineMs'].includes(x))) throw new DomainError(400,'INVALID_REQUEST');
    if (typeof body.text!=='string' || !body.text.trim() || Buffer.byteLength(body.text,'utf8')>16384) throw new DomainError(400,'INVALID_REQUEST');
    if (body.deadlineMs!==undefined && (!Number.isInteger(body.deadlineMs)||body.deadlineMs<50||body.deadlineMs>10000)) throw new DomainError(400,'INVALID_REQUEST');
  }
  function analyze(text) {
    const normalized=text.normalize('NFC').trim();
    const words=normalized.match(/[\p{L}\p{N}]+/gu)??[];
    const sentences=normalized.split(/[.!?]+/u).map(x=>x.trim()).filter(Boolean);
    return {kind:'deterministic-text-statistics',characters:[...normalized].length,words:words.length,sentences:sentences.length,sha256:digest(normalized)};
  }
  function appendReceipt(receipt) {
    const fields={seq:chain.count+1,previousHash:chain.hash,...receipt};
    const entry={...fields,hash:digest(stable(fields))};
    const fd=fs.openSync(ledgerFile,'a',0o600);
    try { fs.writeSync(fd,JSON.stringify(entry)+'\n'); fs.fsyncSync(fd); } finally {fs.closeSync(fd);}
    chain={count:entry.seq,hash:entry.hash}; return {sequence:entry.seq,hash:entry.hash};
  }
  async function run(body,authorization) {
    const principal=authenticate(authorization); metrics.requests++;
    inputPolicy(body,principal); // mandatory before cache
    if(active>=maxActive) { metrics.rejected++; throw new DomainError(429,'QUEUE_SATURATED'); }
    active++; const started=clock();
    try {
      const span=body.deadlineMs??5000;
      const key=digest(stable([principal.tenant,principal.scopes,policyVersion,body.text.normalize('NFC').trim()]));
      let result=cache.get(key); const hit=!!result;
      if(!result) result=analyze(body.text);
      if(clock()-started>=span) throw new DomainError(504,'DEADLINE_EXCEEDED');
      // Independent mechanical verification only. No factual or LLM-safety claims.
      const fresh=analyze(body.text);
      if(stable(fresh)!==stable(result)) throw new DomainError(422,'VERIFICATION_FAILED');
      const evidence={verifier:'deterministic-recomputation-v1',sha256:digest(stable(fresh)),policyVersion};
      if(clock()-started>=span) throw new DomainError(504,'DEADLINE_EXCEEDED');
      const receipt=appendReceipt({at:new Date().toISOString(),tenantHash:digest(principal.tenant),operation:'text.analyze',inputHash:digest(body.text),outputHash:digest(stable(result)),policyVersion,cacheHit:hit,evidence});
      // Only cache after receipt is durable and verification succeeds.
      if(hit) { cache.delete(key); metrics.hits++; }
      cache.set(key,result);
      if(cache.size>cacheLimit) cache.delete(cache.keys().next().value);
      return {ok:true,mode:'LOCAL_DETERMINISTIC',result,cacheHit:hit,verdict:'MECHANICALLY_VERIFIED',receipt};
    } finally { active--; }
  }
  return {authenticate,run,health:()=>({status:'ready',ledgerSequence:chain.count}),metrics:()=>({...metrics,active,cacheEntries:cache.size})};
}
