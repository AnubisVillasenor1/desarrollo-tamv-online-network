import {randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import {GatewayError} from './core.js';
const mac=(secret,s)=>createHmac('sha256',secret).update(s).digest('base64url');
export class TicketAuthority {
 #secret;#used=new Set();
 constructor(secret){ if(!Buffer.isBuffer(secret)||secret.length!==32) throw new GatewayError('INVALID_TICKET_SECRET'); this.#secret=Buffer.from(secret); }
 issue(principal,ttlSec=30){ const claims={id:randomBytes(16).toString('base64url'),owner:principal.owner,tenant:principal.tenant,scopes:[...principal.scopes],exp:Date.now()+ttlSec*1000}; const body=Buffer.from(JSON.stringify(claims)).toString('base64url'); return `${body}.${mac(this.#secret,body)}`; }
 consume(token){ const [body,sig]=String(token).split('.'); if(!body||!sig||!timingSafeEqual(Buffer.from(sig),Buffer.from(mac(this.#secret,body)))) throw new GatewayError('AUTH_DENIED',401); const claims=JSON.parse(Buffer.from(body,'base64url').toString()); if(claims.exp<Date.now()||this.#used.has(claims.id)) throw new GatewayError('AUTH_DENIED',401); this.#used.add(claims.id); return claims; }
}
