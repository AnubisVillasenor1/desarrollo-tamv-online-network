import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const spec=JSON.parse(readFileSync(new URL('../openapi.json',import.meta.url),'utf8'));
if(!spec.openapi?.startsWith('3.')||!spec.paths)throw Error('INVALID_OPENAPI');
const operations=[];
for(const [path,methods] of Object.entries(spec.paths))for(const [method,op] of Object.entries(methods)){
 if(!['get','post','put','patch','delete'].includes(method))continue;
 if(!/^[A-Za-z_$][\w$]*$/.test(op.operationId))throw Error('INVALID_OPERATION_ID');
 operations.push({path,method,operationId:op.operationId});
}
const lines=[`// Generado desde openapi.json. No editar a mano.`,`export class TamvClient {`,`  constructor(baseUrl, getToken) { this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl; this.getToken = getToken; }`,`  async request(method, path, body) {`,`    const token = await this.getToken();`,`    const res = await fetch(this.baseUrl + path, { method, redirect: 'error', headers: { 'authorization': 'Bearer ' + token, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });`,`    if (!res.ok) throw new Error('TAMV_HTTP_' + res.status);`,`    return res.status === 204 ? null : res.json();`,`  }`];
for(const op of operations)lines.push(`  ${op.operationId}(body) { return this.request('${op.method.toUpperCase()}', '${op.path}', ${op.method==='get'?'undefined':'body'}); }`);
lines.push('}');mkdirSync(new URL('../generated/',import.meta.url),{recursive:true});writeFileSync(new URL('../generated/client.js',import.meta.url),lines.join('\n')+'\n');console.log('Generated',operations.length,'operations');
