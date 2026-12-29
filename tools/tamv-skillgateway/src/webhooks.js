import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
import {GatewayError} from './core.js';
export function signWebhook(secret,body,timestamp=Math.floor(Date.now()/1000),eventId=randomUUID()){
 const mac=createHmac('sha256',secret).update(`${timestamp}.${eventId}.`).update(body).digest('hex');return {'x-tamv-timestamp':String(timestamp),'x-tamv-event-id':eventId,'x-tamv-signature':`v1=${mac}`};
}
export function verifyWebhook(secret,body,headers,{now=Math.floor(Date.now()/1000),windowSec=300}={}){
 const ts=Number(headers['x-tamv-timestamp']),id=headers['x-tamv-event-id'],sig=headers['x-tamv-signature'];
 if(!Number.isSafeInteger(ts)||Math.abs(now-ts)>windowSec||typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)||typeof sig!=='string'||!/^v1=[a-f0-9]{64}$/.test(sig))throw new GatewayError('WEBHOOK_AUTH_DENIED',401);
 const expected=createHmac('sha256',secret).update(`${ts}.${id}.`).update(body).digest();const actual=Buffer.from(sig.slice(3),'hex');if(!timingSafeEqual(expected,actual))throw new GatewayError('WEBHOOK_AUTH_DENIED',401);return id;
}
export async function deliverWebhook({url,secret,event,timeoutMs=8000}){
 const target=new URL(url);if(target.protocol!=='https:'||target.username||target.password||target.hash)throw new GatewayError('WEBHOOK_DESTINATION_DENIED');
 const body=Buffer.from(JSON.stringify(event));if(body.length>65536)throw new GatewayError('WEBHOOK_TOO_LARGE');
 const res=await fetch(target,{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeoutMs),headers:{'content-type':'application/json',...signWebhook(secret,body)},body});return res.ok;
}
