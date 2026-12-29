import { randomBytes, randomUUID, createHmac, createHash, timingSafeEqual, createCipheriv, createDecipheriv, generateKeyPairSync, sign, verify } from 'node:crypto';
import { isIP } from 'node:net';

export class GatewayError extends Error {
  constructor(code, status=400) { super(code); this.name='GatewayError'; this.code=code; this.status=status; }
}
const assert = (ok, code, status=400) => { if (!ok) throw new GatewayError(code,status); };
const b64 = b => Buffer.from(b).toString('base64url');
const digest = (key, text) => createHmac('sha256',key).update(text).digest();
const equal = (a,b) => a.length === b.length && timingSafeEqual(a,b);
const allowedId = x => typeof x==='string' && /^[a-zA-Z0-9_.:-]{1,128}$/.test(x);

export class KeyAuthority {
  #pepper; #records=new Map();
  constructor(pepper) { assert(Buffer.isBuffer(pepper) && pepper.length>=32,'INVALID_PEPPER'); this.#pepper=Buffer.from(pepper); }
  issue({owner,tenant,scopes,ttlMs=86400000,environment='test'}) {
    assert(allowedId(owner)&&allowedId(tenant),'INVALID_ID');
    assert(Array.isArray(scopes)&&scopes.length>0&&scopes.every(allowedId),'INVALID_SCOPES');
    assert(Number.isSafeInteger(ttlMs)&&ttlMs>0&&ttlMs<=90*86400000,'INVALID_TTL');
    assert(['test','live'].includes(environment),'INVALID_ENV');
    const id=b64(randomBytes(12)); const secret=b64(randomBytes(32));
    const token=`tamv_${environment}_${id}_${secret}`;
    const rec={id,owner,tenant,scopes:[...new Set(scopes)],environment,status:'active',expiresAt:Date.now()+ttlMs,verifier:digest(this.#pepper,token)};
    this.#records.set(id,rec);
    return {token,id,owner,tenant,scopes:rec.scopes,expiresAt:new Date(rec.expiresAt).toISOString()};
  }
  authenticate(token) {
    assert(typeof token==='string'&&token.length<256,'AUTH_DENIED',401);
    const m=/^tamv_(test|live)_([A-Za-z0-9_-]{16})_([A-Za-z0-9_-]{43})$/.exec(token);
    assert(m,'AUTH_DENIED',401);
    const rec=this.#records.get(m[2]);
    assert(rec && rec.environment===m[1] && equal(digest(this.#pepper,token),rec.verifier) && rec.status==='active' && Date.now()<rec.expiresAt,'AUTH_DENIED',401);
    return {id:rec.id,owner:rec.owner,tenant:rec.tenant,scopes:[...rec.scopes]};
  }
  revoke(id) { const rec=this.#records.get(id); assert(rec,'NOT_FOUND',404); rec.status='revoked'; return true; }
  rotate(id) { const old=this.#records.get(id); assert(old&&old.status==='active','NOT_FOUND',404); const next=this.issue({owner:old.owner,tenant:old.tenant,scopes:old.scopes,environment:old.environment,ttlMs:Math.max(1,old.expiresAt-Date.now())}); old.status='revoked'; return next; }
  list(owner) { return [...this.#records.values()].filter(r=>r.owner===owner).map(({id,owner,tenant,scopes,status,expiresAt})=>({id,owner,tenant,scopes,status,expiresAt:new Date(expiresAt).toISOString()})); }
}

export class CrownPolicy {
  constructor(rules=[]) { this.rules=rules; }
  evaluate(principal, {tenant,action,resource}) {
    if (!principal || principal.tenant!==tenant || !allowedId(action)||!allowedId(resource)) return false;
    if (!principal.scopes.includes(action)) return false;
    return this.rules.some(r=>r.effect==='allow' && r.tenant===tenant && r.action===action && (r.resource===resource || r.resource==='*') && (r.owner===principal.owner || r.owner==='*'));
  }
  require(principal,request) { assert(this.evaluate(principal,request),'CROWN_DENIED',403); }
}

export class CryptoCore {
  #key;
  constructor(key) { assert(Buffer.isBuffer(key)&&key.length===32,'INVALID_ENCRYPTION_KEY'); this.#key=Buffer.from(key); }
  encrypt(value,aad) {
    assert(typeof aad==='string'&&aad.length>0,'AAD_REQUIRED');
    const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',this.#key,iv);
    cipher.setAAD(Buffer.from(aad));
    const ciphertext=Buffer.concat([cipher.update(Buffer.from(JSON.stringify(value))),cipher.final()]);
    return {v:1,alg:'AES-256-GCM',iv:b64(iv),ciphertext:b64(ciphertext),tag:b64(cipher.getAuthTag())};
  }
  decrypt(envelope,aad) {
    assert(envelope?.v===1&&envelope.alg==='AES-256-GCM'&&typeof aad==='string'&&aad.length>0,'INVALID_ENVELOPE');
    try { const iv=Buffer.from(envelope.iv,'base64url'),tag=Buffer.from(envelope.tag,'base64url'); assert(iv.length===12&&tag.length===16,'INVALID_ENVELOPE'); const decipher=createDecipheriv('aes-256-gcm',this.#key,iv); decipher.setAAD(Buffer.from(aad)); decipher.setAuthTag(tag); return JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext,'base64url')),decipher.final()]).toString()); }
    catch { throw new GatewayError('DECRYPT_FAILED',400); }
  }
}

export class NvidaAuthority {
  #privateKey; publicKey;
  constructor() { const pair=generateKeyPairSync('ed25519'); this.#privateKey=pair.privateKey; this.publicKey=pair.publicKey; this.revoked=new Set(); }
  issue({subject,issuer='tamv:identity',ttlMs=3600000}) {
    assert(allowedId(subject)&&allowedId(issuer),'INVALID_ID'); assert(Number.isSafeInteger(ttlMs)&&ttlMs>0&&ttlMs<=86400000,'INVALID_TTL');
    const payload={schema:'tamv.nvida.v1',id:randomUUID(),subject,issuer,issuedAt:Date.now(),expiresAt:Date.now()+ttlMs};
    const data=b64(Buffer.from(JSON.stringify(payload))); return {payload:data,signature:b64(sign(null,Buffer.from(data),this.#privateKey))};
  }
  verify(credential) {
    try { const {payload,signature}=credential; const obj=JSON.parse(Buffer.from(payload,'base64url').toString()); return obj.schema==='tamv.nvida.v1' && !this.revoked.has(obj.id) && Date.now()>=obj.issuedAt && Date.now()<obj.expiresAt && verify(null,Buffer.from(payload),this.publicKey,Buffer.from(signature,'base64url')); }
    catch { return false; }
  }
  revoke(id) { assert(typeof id==='string','INVALID_ID'); this.revoked.add(id); }
}

export class Telemetry {
  #events=[]; #salt;
  constructor(salt) { assert(Buffer.isBuffer(salt)&&salt.length>=32,'INVALID_TELEMETRY_SALT'); this.#salt=Buffer.from(salt); }
  actorRef(actor) { return b64(digest(this.#salt,String(actor))).slice(0,22); }
  record({skill,mode,ok,ms,status,code,actor}) {
    const event={skill:allowedId(skill)?skill:'unknown',mode:['rest','live_ws','plugin'].includes(mode)?mode:'plugin',ok:!!ok,ms:Math.max(0,Math.round(ms)),status:Number.isInteger(status)?status:undefined,code:allowedId(code)?code:undefined,actor:this.actorRef(actor),at:new Date().toISOString()};
    this.#events.push(event); if(this.#events.length>10000)this.#events.shift();
  }
  summary() { const n=this.#events.length, ok=this.#events.filter(e=>e.ok).length; const bySkill={}; for(const e of this.#events){ const a=bySkill[e.skill]??={calls:0,success:0,totalMs:0};a.calls++;a.success+=Number(e.ok);a.totalMs+=e.ms; } return {calls:n,successRate:n?ok/n:0,avgMs:n?Math.round(this.#events.reduce((s,e)=>s+e.ms,0)/n):0,bySkill:Object.fromEntries(Object.entries(bySkill).map(([k,v])=>[k,{calls:v.calls,success:v.success,avgMs:Math.round(v.totalMs/v.calls)}]))}; }
}

export class SecurityLedger {
  #events=[]; #last='0'.repeat(64);
  append(type,actor,result) { assert(allowedId(type)&&allowedId(result),'INVALID_EVENT'); const event={id:randomUUID(),type,actorRef:createHash('sha256').update(String(actor)).digest('hex').slice(0,16),result,at:new Date().toISOString(),prev:this.#last}; const hash=createHash('sha256').update(JSON.stringify(event)).digest('hex'); this.#events.push({event,hash});this.#last=hash;return hash; }
  verify() { let prev='0'.repeat(64); for(const {event,hash} of this.#events){ if(event.prev!==prev||createHash('sha256').update(JSON.stringify(event)).digest('hex')!==hash)return false;prev=hash; } return true; }
}

export class SkillGateway {
  #plugins=new Map(); #endpoints=new Map();
  constructor({keys,policy,telemetry,ledger}) { this.keys=keys;this.policy=policy;this.telemetry=telemetry;this.ledger=ledger; }
  registerEndpoint(spec) {
    assert(allowedId(spec.id)&&allowedId(spec.action)&&allowedId(spec.tenant)&&allowedId(spec.resource),'INVALID_ENDPOINT');
    const url=new URL(spec.url); assert(url.protocol==='https:'&&!url.username&&!url.password&&!url.hash&&!isIP(url.hostname)&&!url.hostname.endsWith('.local')&&url.hostname!=='localhost','DESTINATION_DENIED');
    assert(['GET','POST','PUT','PATCH','DELETE'].includes(spec.method),'INVALID_METHOD');
    this.#endpoints.set(spec.id,{...spec,url:url.toString()});
  }
  registerPlugin({id,tenant,action,resource,execute}) { assert(allowedId(id)&&allowedId(tenant)&&allowedId(action)&&allowedId(resource)&&typeof execute==='function','INVALID_PLUGIN'); this.#plugins.set(id,{id,tenant,action,resource,execute}); }
  async #run(token, spec,mode,work) {
    const start=performance.now(); let actor='unknown',ok=false,code='OK',status;
    try { const principal=this.keys.authenticate(token);actor=principal.owner;this.policy.require(principal,spec);const result=await work(principal);ok=true;return result; }
    catch(err) { code=err instanceof GatewayError?err.code:'EXECUTION_FAILED';status=err instanceof GatewayError?err.status:502;throw new GatewayError(code,status); }
    finally { this.telemetry.record({skill:spec.id,mode,ok,ms:performance.now()-start,status,code,actor});this.ledger.append('SKILL_EXECUTION',actor,ok?'success':code); }
  }
  async invokeRest(token,id,body,{timeoutMs=10000}={}) {
    const spec=this.#endpoints.get(id);assert(spec,'ENDPOINT_NOT_FOUND',404);assert(Number.isInteger(timeoutMs)&&timeoutMs>=100&&timeoutMs<=30000,'INVALID_TIMEOUT');
    return this.#run(token,spec,'rest',async()=>{
      // URL fijada en el registro, sin redirecciones ni destinos aportados por el solicitante.
      const res=await fetch(spec.url,{method:spec.method,redirect:'error',signal:AbortSignal.timeout(timeoutMs),headers:{'content-type':'application/json','accept':'application/json'},body:spec.method==='GET'?undefined:JSON.stringify(body??{})});
      assert(res.ok,'UPSTREAM_FAILURE',502);const text=await res.text();assert(text.length<=1024*1024,'RESPONSE_TOO_LARGE',502);try{return text?JSON.parse(text):null;}catch{throw new GatewayError('INVALID_UPSTREAM_JSON',502);}
    });
  }
  async invokePlugin(token,id,input) { const spec=this.#plugins.get(id);assert(spec,'PLUGIN_NOT_FOUND',404);return this.#run(token,spec,'plugin',async principal=>spec.execute(input,{owner:principal.owner,tenant:principal.tenant,scopes:[...principal.scopes]})); }
}
