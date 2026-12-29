import http from 'node:http';
import {createCore,DomainError} from './core.mjs';
import path from 'node:path';
const core=createCore({apiKey:process.env.HYPERCORE_API_KEY,ledgerFile:path.resolve(process.env.HYPERCORE_LEDGER_FILE||'./data/audit.jsonl'),policyVersion:process.env.HYPERCORE_POLICY_VERSION||'policy-v1'});
const host='127.0.0.1',port=Number(process.env.PORT||8787);
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
const server=http.createServer(async(req,res)=>{
  try {
    if(req.method==='GET'&&req.url==='/health') return send(res,200,{status:'up',scope:'local-only'});
    const auth=req.headers.authorization;
    if(req.method==='GET'&&req.url==='/v1/metrics'){core.authenticate(auth);return send(res,200,core.metrics());}
    if(req.method==='GET'&&req.url==='/v1/readiness'){core.authenticate(auth);return send(res,200,core.health());}
    if(req.method!=='POST'||req.url!=='/v1/text/analyze')return send(res,404,{ok:false,code:'NOT_FOUND'});
    core.authenticate(auth);
    const parts=[];let size=0;
    for await(const part of req){size+=part.length;if(size>20000)throw new DomainError(413,'PAYLOAD_TOO_LARGE');parts.push(part);}
    let body;try{body=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{throw new DomainError(400,'INVALID_JSON');}
    return send(res,200,await core.run(body,auth));
  }catch(e){return send(res,e instanceof DomainError?e.status:503,{ok:false,code:e instanceof DomainError?e.code:'INTERNAL_UNAVAILABLE'});}
});
server.requestTimeout=12000;server.headersTimeout=10000;server.listen(port,host,()=>console.log(`HyperCore MVP listening on http://${host}:${port}`));
