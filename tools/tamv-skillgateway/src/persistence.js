import pg from 'pg';
import {randomBytes,randomUUID,createHmac,timingSafeEqual} from 'node:crypto';
import {GatewayError} from './core.js';
const h=(key,s)=>createHmac('sha256',key).update(s).digest();
const eq=(a,b)=>a.length===b.length&&timingSafeEqual(a,b);
export class PgStore {
 constructor({connectionString,pepper}) {if(!connectionString||!Buffer.isBuffer(pepper)||pepper.length<32)throw new Error('DB_CONFIG_INVALID');this.pool=new pg.Pool({connectionString,max:10,connectionTimeoutMillis:5000,idleTimeoutMillis:30000});this.pepper=Buffer.from(pepper);}
 async close(){await this.pool.end();}
 async issue({owner,tenant,scopes,ttlMs=3600000,environment='test'}) {
  if(!/^[\w:.-]{1,128}$/.test(owner)||!/^[\w:.-]{1,128}$/.test(tenant)||!Array.isArray(scopes)||!scopes.length||!scopes.every(s=>/^[\w:.-]{1,128}$/.test(s))||!Number.isSafeInteger(ttlMs)||ttlMs<1000||ttlMs>7776000000||!['test','live'].includes(environment))throw new GatewayError('INVALID_KEY_REQUEST');
  const id=randomBytes(12).toString('base64url'),token=`tamv_${environment}_${id}_${randomBytes(32).toString('base64url')}`;
  const expiresAt=new Date(Date.now()+ttlMs);
  await this.pool.query('INSERT INTO tamv_keys(id,owner_id,tenant_id,environment,scopes,verifier,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,owner,tenant,environment,scopes,h(this.pepper,token),expiresAt]);
  return {id,token,expiresAt:expiresAt.toISOString()};
 }
 async authenticate(token){const m=typeof token==='string'&&token.length<256?/^tamv_(test|live)_([A-Za-z0-9_-]{16})_([A-Za-z0-9_-]{43})$/.exec(token):null;if(!m)throw new GatewayError('AUTH_DENIED',401);
  const {rows}=await this.pool.query('SELECT owner_id,tenant_id,environment,scopes,verifier,status,expires_at FROM tamv_keys WHERE id=$1',[m[2]]);
  const r=rows[0];if(!r||r.environment!==m[1]||r.status!=='active'||new Date(r.expires_at).getTime()<=Date.now()||!eq(h(this.pepper,token),r.verifier))throw new GatewayError('AUTH_DENIED',401);
  return {owner:r.owner_id,tenant:r.tenant_id,scopes:r.scopes,keyId:m[2]};
 }
 async revoke(id,tenant){const {rowCount}=await this.pool.query("UPDATE tamv_keys SET status='revoked' WHERE id=$1 AND tenant_id=$2 AND status='active'",[id,tenant]);return rowCount===1;}
 async publish(tenant,topic,payload){const id=randomUUID();const {rows}=await this.pool.query('INSERT INTO tamv_events(id,tenant_id,topic,payload) VALUES($1,$2,$3,$4) RETURNING seq',[id,tenant,topic,payload]);return {id,seq:String(rows[0].seq),topic,payload};}
 async replay(tenant,after=0,limit=100){const {rows}=await this.pool.query('SELECT seq,id,topic,payload FROM tamv_events WHERE tenant_id=$1 AND seq>$2 ORDER BY seq LIMIT $3',[tenant,String(after),Math.min(100,Math.max(1,limit))]);return rows.map(r=>({seq:String(r.seq),id:r.id,topic:r.topic,payload:r.payload}));}
 async inbox(tenant,eventId,payload){const {rowCount}=await this.pool.query('INSERT INTO tamv_webhook_inbox(tenant_id,event_id,payload) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[tenant,eventId,payload]);return rowCount===1;}
 async enqueueWebhook(tenant,endpointId,payload){const id=randomUUID();await this.pool.query('INSERT INTO tamv_webhook_outbox(id,tenant_id,endpoint_id,payload) VALUES($1,$2,$3,$4)',[id,tenant,endpointId,payload]);return id;}
 async claimWebhooks(limit=10){const {rows}=await this.pool.query(`UPDATE tamv_webhook_outbox SET locked_at=now() WHERE id IN (SELECT id FROM tamv_webhook_outbox WHERE delivered_at IS NULL AND next_attempt_at<=now() AND (locked_at IS NULL OR locked_at<now()-interval '2 minutes') ORDER BY next_attempt_at FOR UPDATE SKIP LOCKED LIMIT $1) RETURNING *`,[limit]);return rows;}
 async finishWebhook(id,success){if(success)await this.pool.query('UPDATE tamv_webhook_outbox SET delivered_at=now(),locked_at=NULL WHERE id=$1',[id]);else await this.pool.query("UPDATE tamv_webhook_outbox SET attempts=attempts+1,locked_at=NULL,next_attempt_at=now()+(LEAST(3600,POWER(2,LEAST(attempts,11)))::text||' seconds')::interval,last_error='DELIVERY_FAILED' WHERE id=$1",[id]);}
}
