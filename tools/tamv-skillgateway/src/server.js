import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {PgStore} from './persistence.js';
import {TicketAuthority,attachLive} from './live.js';
import {verifyWebhook} from './webhooks.js';
import {HermesAdapter} from './hermes.js';
import {GatewayError} from './core.js';
const required=(name)=>{const v=process.env[name];if(!v)throw Error(`MISSING_${name}`);return v;};
const bytes=(name)=>{const b=Buffer.from(required(name),'base64');if(b.length!==32)throw Error(`INVALID_${name}`);return b;};
const store=new PgStore({connectionString:required('DATABASE_URL'),pepper:bytes('TAMV_PEPPER_B64')});
const tickets=new TicketAuthority(bytes('TAMV_TICKET_SECRET_B64'));
const hermes=new HermesAdapter({baseUrl:process.env.HERMES_BASE_URL||'http://127.0.0.1:8642/v1',apiKey:required('HERMES_API_KEY')});
const origins=required('TAMV_ALLOWED_ORIGINS').split(',').map(x=>x.trim());
const webhookSecret=required('TAMV_WEBHOOK_SECRET');
async function read(req,max=65536){const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size>max)throw new GatewayError('BODY_TOO_LARGE',413);chunks.push(c);}return Buffer.concat(chunks);}
function json(res,status,obj){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(obj));}
async function auth(req,scope){const h=req.headers.authorization;if(typeof h!=='string'||!h.startsWith('Bearer '))throw new GatewayError('AUTH_DENIED',401);const principal=await store.authenticate(h.slice(7));if(!principal.scopes.includes(scope))throw new GatewayError('CROWN_DENIED',403);return principal;}
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&path==='/healthz')return json(res,200,{ok:true});
 if(req.method==='POST'&&path==='/v1/live/ticket'){const principal=await auth(req,'events.read');return json(res,200,{ticket:tickets.issue(principal),expiresInSeconds:30});}
 if(req.method==='POST'&&path==='/v1/events'){const principal=await auth(req,'events.write');const body=JSON.parse((await read(req)).toString());if(typeof body.topic!=='string'||!/^[\w:.-]{1,128}$/.test(body.topic))throw new GatewayError('INVALID_TOPIC');const event=await store.publish(principal.tenant,body.topic,body.payload??{});return json(res,201,event);}
 if(req.method==='POST'&&path==='/v1/webhooks/inbound'){const raw=await read(req);const eventId=verifyWebhook(webhookSecret,raw,req.headers);const payload=JSON.parse(raw.toString());if(typeof payload.tenant!=='string'||!/^[\w:.-]{1,128}$/.test(payload.tenant))throw new GatewayError('INVALID_TENANT');const inserted=await store.inbox(payload.tenant,eventId,payload);return json(res,202,{accepted:inserted});}
 if(req.method==='POST'&&path==='/v1/hermes/chat'){const principal=await auth(req,'hermes.chat');const body=JSON.parse((await read(req)).toString());const result=await hermes.chat(body.message,{sessionId:`tamv:${principal.tenant}:${principal.owner}`});return json(res,200,result);}
 return json(res,404,{error:'NOT_FOUND'});
 }catch(e){const status=e instanceof GatewayError?e.status:500;return json(res,status,{error:e instanceof GatewayError?e.code:'INTERNAL_ERROR'});}});
const live=attachLive(server,{tickets,store,allowedOrigins:origins});
server.listen(Number(process.env.PORT||8080),process.env.HOST||'127.0.0.1');
const shutdown=()=>{live.close();server.close(async()=>{await store.close();process.exit(0);});};process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
