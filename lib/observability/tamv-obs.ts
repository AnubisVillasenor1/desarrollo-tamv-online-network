import {createHash,randomBytes,sign,verify,type KeyLike} from 'node:crypto';
export type Federation='F1'|'F2'|'F3'|'F4'|'F5'|'F6'|'F7';
export interface Governance {identity:boolean;authority:boolean;policy:boolean;evidence:boolean;safety:boolean}
export interface BuildArgs {federation:Federation;service:string;latencyMs:number;statusCode:number;governance?:Governance;level?:string;sublevel?:string;runtime?:string;stage?:string;errorCode?:string|null;traceId?:string;spanId?:string;timestamp?:string}
export const ATTRIBUTION = "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses";
export function failClosed(g:Partial<Governance>):'ALLOW'|'DENY'{return (g.identity===true&&g.authority===true&&g.policy===true&&g.evidence===true&&g.safety===true)?'ALLOW':'DENY';}
export function canonical(value:unknown):string {
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
 const r=value as Record<string,unknown>;return `{${Object.keys(r).sort().map(k=>`${JSON.stringify(k)}:${canonical(r[k])}`).join(',')}}`;
}
export function build(args:BuildArgs){
 const level=args.level??'L0',sublevel=args.sublevel??'P0',stage=args.stage??'EXECUTION';
 if(!/^F[1-7]$/.test(args.federation)||!/^L([0-9]|10)$/.test(level)||!/^P([0-9]|10)$/.test(sublevel)||!['CAPABILITY','AUTHORITY','EXECUTION','EVIDENCE','LEARNING','PRODUCTION'].includes(stage))throw Error('INVALID_CONTEXT');
 if(!args.service||args.service.length>128||!Number.isFinite(args.latencyMs)||args.latencyMs<0||!Number.isInteger(args.statusCode)||args.statusCode<100||args.statusCode>599)throw Error('INVALID_TELEMETRY');
 const trace=args.traceId??randomBytes(16).toString('hex'),span=args.spanId??randomBytes(8).toString('hex');
 if(!/^[0-9a-f]{32}$/.test(trace)||!/^[0-9a-f]{16}$/.test(span))throw Error('INVALID_TRACE');
 return {schema_version:'2.0.0',timestamp:args.timestamp??new Date().toISOString(),trace_id:trace,span_id:span,tamv_context:{federation:args.federation,level,sublevel,service:args.service,runtime:args.runtime??'node'},telemetry:{latency_ms:Math.round(args.latencyMs*1000)/1000,status_code:args.statusCode,error_code:args.errorCode??null},governance:{stage,decision:args.governance?failClosed(args.governance):'NOT_EVALUATED',policy_version:'crown-v1',authorization_verified:false},attribution:ATTRIBUTION};
}
export function seal<T extends object>(payload:T,key?:KeyLike,keyId?:string){
 if('bookpi' in payload)throw Error('ALREADY_SEALED');const raw=Buffer.from(canonical(payload));
 const bookpi:{sha256:string;algorithm:string;ed25519_sig?:string;key_id?:string}={sha256:createHash('sha256').update(raw).digest('hex'),algorithm:'tamv-c14n-json-v1'};
 if(key){bookpi.ed25519_sig=sign(null,raw,key).toString('base64');if(keyId)bookpi.key_id=keyId;}
 return {...payload,bookpi};
}
export function verifyEvent(event:Record<string,any>,key?:KeyLike):boolean{
 try{const {bookpi,...payload}=event;const raw=Buffer.from(canonical(payload));if(createHash('sha256').update(raw).digest('hex')!==bookpi.sha256)return false;
 if(bookpi.ed25519_sig){if(!key)return false;return verify(null,raw,key,Buffer.from(bookpi.ed25519_sig,'base64'));}return true;}catch{return false;}
}
export async function ship(event:Record<string,any>,endpoint='http://127.0.0.1:4318/v1/logs'):Promise<boolean>{
 if(!verifyEvent(event))return false;
 const attrs=[{key:'service.name',value:{stringValue:event.tamv_context.service}},{key:'tamv.federation',value:{stringValue:event.tamv_context.federation}}];
 const payload={resourceLogs:[{resource:{attributes:attrs},scopeLogs:[{scope:{name:'tamv-obs-core'},logRecords:[{timeUnixNano:(BigInt(Date.now())*1000000n).toString(),traceId:event.trace_id,spanId:event.span_id,severityText:event.telemetry.status_code>=500?'ERROR':'INFO',body:{stringValue:JSON.stringify(event)}}]}]}]};
 try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(2000)});return r.ok;}catch{return false;}
}
