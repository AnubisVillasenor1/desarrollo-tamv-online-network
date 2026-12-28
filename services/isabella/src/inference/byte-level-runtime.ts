import { createHash, randomUUID } from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import { lstat, open, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import type { GenerationRequest, GenerationResult, InferenceAdapter, ModelDescriptor } from './types';

const MODEL_ID = 'allenai/Bolmo-1B' as const;
const HASH = /^[a-f0-9]{64}$/u;
const REVISION = /^[a-f0-9]{40}$/u;
const MAX_FILES = 512;
const MAX_BYTES = 80 * 1024 * 1024 * 1024;

export class ByteLevelRuntimeError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(code: string, status = 503) {
    super(code);
    this.name = 'ByteLevelRuntimeError';
    this.code = code;
    this.status = status;
  }
}
export interface ByteModelFile { readonly path: string; readonly bytes: number; readonly sha256: string }
export interface ByteLevelModelManifest {
  readonly schemaVersion: 1; readonly modelFamily: 'BOLMO'; readonly architecture: 'byte-level'; readonly modelType: 'bolmo';
  readonly modelId: typeof MODEL_ID; readonly revision: string; readonly license: 'Apache-2.0'; readonly retrievedAt: string;
  readonly files: readonly ByteModelFile[]; readonly manifestSha256: string;
}
export interface BytePolicyContext {
  readonly traceId: string; readonly tenantId: string; readonly action: 'isabella.byte_inference';
  readonly modelId: string; readonly modelRevision: string; readonly modelManifestSha256: string;
  readonly inputSha256: string; readonly inputBytes: number; readonly maxOutputBytes: number;
}
export interface BytePolicyDecision { readonly allowed: boolean; readonly decisionId: string; readonly policyVersion: string; readonly reasonCode?: string }
export type ByteAuditEvent = Readonly<Record<string, string | number | boolean | null>>;
export interface ByteLevelRuntimeOptions {
  readonly baseUrl: string; readonly apiKey?: string; readonly manifest: ByteLevelModelManifest;
  readonly maxInputBytes?: number; readonly maxOutputBytes?: number; readonly contextWindowBytes?: number;
  readonly timeoutMs?: number; readonly allowRemote?: boolean; readonly allowedHosts?: readonly string[];
  readonly authorize: (context: BytePolicyContext) => Promise<BytePolicyDecision>;
  readonly persistAudit: (event: ByteAuditEvent) => Promise<string>; readonly fetchImpl?: typeof fetch; readonly now?: () => number;
}
const digest = (input: Uint8Array | string) => createHash('sha256').update(input).digest('hex');
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>;
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stableJson(v[k])).join(',') + '}';
  }
  const out = JSON.stringify(value);
  if (out === undefined) throw new ByteLevelRuntimeError('BYTE_MANIFEST_INVALID', 400);
  return out;
}
function safePath(value: string): boolean {
  return !!value && !value.startsWith('/') && !value.includes('\\') && !/^[A-Za-z]:/u.test(value)
    && value.split('/').every((part) => part !== '' && part !== '.' && part !== '..');
}
function sortFiles(files: readonly ByteModelFile[]): ByteModelFile[] {
  return files.map((f) => ({path:f.path,bytes:f.bytes,sha256:f.sha256})).sort((a,b)=>a.path.localeCompare(b.path,'en'));
}
export function computeByteLevelManifestSha256(manifest: Omit<ByteLevelModelManifest,'manifestSha256'> | ByteLevelModelManifest): string {
  const body = { ...manifest } as Record<string, unknown>; delete body.manifestSha256;
  return digest(stableJson(body));
}
export function validateByteLevelModelManifest(raw: unknown): ByteLevelModelManifest {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ByteLevelRuntimeError('BYTE_MANIFEST_INVALID');
  const m = raw as Partial<ByteLevelModelManifest>;
  if (m.schemaVersion !== 1 || m.modelFamily !== 'BOLMO' || m.architecture !== 'byte-level' || m.modelType !== 'bolmo'
    || m.modelId !== MODEL_ID || !REVISION.test(m.revision ?? '') || m.license !== 'Apache-2.0'
    || !m.retrievedAt || !Number.isFinite(Date.parse(m.retrievedAt)) || !Array.isArray(m.files)
    || m.files.length < 2 || m.files.length > MAX_FILES || !HASH.test(m.manifestSha256 ?? '')) throw new ByteLevelRuntimeError('BYTE_MANIFEST_INVALID');
  const seen = new Set<string>(); let total = 0;
  for (const f of m.files) {
    if (!f || !safePath(f.path) || !Number.isSafeInteger(f.bytes) || f.bytes <= 0 || !HASH.test(f.sha256 ?? '') || seen.has(f.path)) throw new ByteLevelRuntimeError('BYTE_MANIFEST_INVALID');
    seen.add(f.path); total += f.bytes;
    if (total > MAX_BYTES) throw new ByteLevelRuntimeError('BYTE_MODEL_TOO_LARGE');
  }
  if (!seen.has('config.json') || !m.files.some((f) => f.path.endsWith('.safetensors'))) throw new ByteLevelRuntimeError('BYTE_MANIFEST_INCOMPLETE');
  const normalized = { schemaVersion:1 as const, modelFamily:'BOLMO' as const, architecture:'byte-level' as const, modelType:'bolmo' as const, modelId:MODEL_ID,
    revision:m.revision as string, license:'Apache-2.0' as const, retrievedAt:m.retrievedAt as string, files:sortFiles(m.files),
    manifestSha256:m.manifestSha256 as string };
  if (computeByteLevelManifestSha256(normalized) !== normalized.manifestSha256) throw new ByteLevelRuntimeError('BYTE_MANIFEST_DIGEST_MISMATCH');
  return Object.freeze({...normalized,files:Object.freeze(normalized.files.map((f)=>Object.freeze(f)))});
}
const SAFE_READ_FLAGS = fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0) | (fsConstants.O_NONBLOCK ?? 0);

async function readFileNoFollow(file: string, maxBytes: number): Promise<Buffer> {
  let handle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    handle = await open(file, SAFE_READ_FLAGS);
    const before = await handle.stat();
    if (!before.isFile()) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_INVALID', 400);
    if (before.size > maxBytes) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_TOO_LARGE', 400);
    const bytes = await handle.readFile();
    const after = await handle.stat();
    const pathInfo = await lstat(file);
    if (before.dev !== after.dev || before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.mode !== after.mode
      || !pathInfo.isFile() || pathInfo.isSymbolicLink() || pathInfo.dev !== before.dev || pathInfo.ino !== before.ino || pathInfo.mode !== before.mode) {
      throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_CHANGED_DURING_READ', 409);
    }
    return bytes;
  } catch (error) {
    if (error instanceof ByteLevelRuntimeError) throw error;
    throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_READ_FAILED', 503);
  } finally {
    if (handle) {
      try { await handle.close(); } catch { /* preserve the verified read result */ }
    }
  }
}

export async function loadByteLevelModelManifest(filePath: string): Promise<ByteLevelModelManifest> {
  const resolved = path.resolve(filePath);
  let info;
  try { info = await lstat(resolved); } catch { throw new ByteLevelRuntimeError('BYTE_MANIFEST_NOT_FOUND'); }
  if (!info.isFile() || info.isSymbolicLink() || info.size > 1_000_000) throw new ByteLevelRuntimeError('BYTE_MANIFEST_FILE_INVALID');
  try {
    const bytes = await readFileNoFollow(resolved, 1_000_000);
    return validateByteLevelModelManifest(JSON.parse(bytes.toString('utf8')) as unknown);
  } catch (error) {
    if (error instanceof ByteLevelRuntimeError) {
      if (error.code === 'BYTE_MODEL_FILE_READ_FAILED') throw new ByteLevelRuntimeError('BYTE_MANIFEST_NOT_FOUND');
      if (error.code === 'BYTE_MODEL_FILE_INVALID' || error.code === 'BYTE_MODEL_FILE_TOO_LARGE') throw new ByteLevelRuntimeError('BYTE_MANIFEST_FILE_INVALID');
      throw error;
    }
    throw new ByteLevelRuntimeError('BYTE_MANIFEST_JSON_INVALID');
  }
}

async function hashFile(file: string, maxBytes = MAX_BYTES, expectedBytes?: number, requireReadOnly = false): Promise<{bytes:number;sha256:string}> {
  let handle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    handle = await open(file, SAFE_READ_FLAGS);
    const before = await handle.stat();
    if (!before.isFile()) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_INVALID', 400);
    if (requireReadOnly && (before.mode & 0o222) !== 0) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_MUTABLE', 503);
    if (before.size > maxBytes || (expectedBytes !== undefined && before.size !== expectedBytes)) {
      throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_SIZE_MISMATCH', 400);
    }
    const hash = createHash('sha256');
    let bytes = 0;
    const stream = handle.createReadStream({ autoClose: false });
    for await (const chunk of stream) {
      bytes += chunk.length;
      if (bytes > maxBytes) throw new ByteLevelRuntimeError('BYTE_MODEL_TOO_LARGE', 400);
      hash.update(chunk);
    }
    const after = await handle.stat();
    const pathInfo = await lstat(file);
    if (before.dev !== after.dev || before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.mode !== after.mode
      || !pathInfo.isFile() || pathInfo.isSymbolicLink() || pathInfo.dev !== before.dev || pathInfo.ino !== before.ino || pathInfo.mode !== before.mode
      || (requireReadOnly && ((after.mode & 0o222) !== 0 || (pathInfo.mode & 0o222) !== 0))) {
      throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_CHANGED_DURING_READ', 409);
    }
    return { bytes, sha256: hash.digest('hex') };
  } catch (error) {
    if (error instanceof ByteLevelRuntimeError) throw error;
    throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_READ_FAILED', 503);
  } finally {
    if (handle) {
      try { await handle.close(); } catch { /* preserve the verified hash result */ }
    }
  }
}

async function modelRoot(dir: string): Promise<string> {
  const requested = path.resolve(dir);
  let before;
  try { before = await lstat(requested); } catch { throw new ByteLevelRuntimeError('BYTE_MODEL_DIR_INVALID', 400); }
  if (!before.isDirectory() || before.isSymbolicLink()) throw new ByteLevelRuntimeError('BYTE_MODEL_DIR_INVALID', 400);
  const resolved = await realpath(requested);
  const after = await lstat(requested);
  const parentInfo = await lstat(path.dirname(resolved));
  if (!after.isDirectory() || after.isSymbolicLink() || before.dev !== after.dev || before.ino !== after.ino) {
    throw new ByteLevelRuntimeError('BYTE_MODEL_DIR_CHANGED', 409);
  }
  if (!parentInfo.isDirectory() || parentInfo.isSymbolicLink() || (parentInfo.mode & 0o022) !== 0) {
    throw new ByteLevelRuntimeError('BYTE_MODEL_PARENT_MUTABLE', 503);
  }
  return resolved;
}

async function collectModelPaths(root: string, requireReadOnly = false): Promise<string[]> {
  const paths: string[] = [];
  async function walk(directory: string): Promise<void> {
    const directoryInfo = await lstat(directory);
    if (!directoryInfo.isDirectory() || directoryInfo.isSymbolicLink()) throw new ByteLevelRuntimeError('BYTE_MODEL_DIR_INVALID', 400);
    if (requireReadOnly && (directoryInfo.mode & 0o222) !== 0) throw new ByteLevelRuntimeError('BYTE_MODEL_TREE_MUTABLE', 503);
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
    for (const entry of entries) {
      const absolute = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new ByteLevelRuntimeError('BYTE_MODEL_SYMLINK_REJECTED', 400);
      if (['.git', '.cache', '__pycache__'].includes(entry.name)) {
        throw new ByteLevelRuntimeError('BYTE_MODEL_METADATA_DIR_REJECTED', 400);
      }
      if (entry.isDirectory()) {
        await walk(absolute);
        continue;
      }
      if (!entry.isFile()) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_TYPE_INVALID', 400);
      const info = await lstat(absolute);
      if (!info.isFile() || info.isSymbolicLink()) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_INVALID', 400);
      if (requireReadOnly && (info.mode & 0o222) !== 0) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_MUTABLE', 503);
      const relative = path.relative(root, absolute).split(path.sep).join('/');
      if (!safePath(relative)) throw new ByteLevelRuntimeError('BYTE_MODEL_PATH_INVALID', 400);
      paths.push(relative);
      if (paths.length > MAX_FILES) throw new ByteLevelRuntimeError('BYTE_MODEL_TOO_MANY_FILES', 400);
    }
  }
  await walk(root);
  return paths.sort((a, b) => a.localeCompare(b, 'en'));
}
export async function buildByteLevelModelManifest(input: {modelDir:string;modelId:string;revision:string;now?:()=>Date}): Promise<ByteLevelModelManifest> {
  if (input.modelId !== MODEL_ID || !REVISION.test(input.revision)) throw new ByteLevelRuntimeError('BYTE_MODEL_ID_OR_REVISION_INVALID',400);
  const root = await modelRoot(input.modelDir);
  const paths = await collectModelPaths(root);
  if (!paths.includes('config.json') || !paths.some((p) => p.endsWith('.safetensors'))) throw new ByteLevelRuntimeError('BYTE_MODEL_SNAPSHOT_INCOMPLETE', 400);
  let config: unknown, configSha256: string;
  try {
    const configBytes = await readFileNoFollow(path.join(root, 'config.json'), 1_000_000);
    config = JSON.parse(configBytes.toString('utf8')) as unknown;
    configSha256 = digest(configBytes);
  } catch { throw new ByteLevelRuntimeError('BYTE_MODEL_CONFIG_INVALID', 400); }
  if (!config || typeof config !== 'object' || (config as Record<string, unknown>).model_type !== 'bolmo') throw new ByteLevelRuntimeError('BYTE_MODEL_ARCHITECTURE_MISMATCH', 400);
  const files: ByteModelFile[] = [];
  let total = 0;
  for (const rel of paths) {
    const item = await hashFile(path.join(root, rel), MAX_BYTES - total);
    if (rel === 'config.json' && item.sha256 !== configSha256) throw new ByteLevelRuntimeError('BYTE_MODEL_CONFIG_CHANGED_DURING_MANIFEST_BUILD', 409);
    total += item.bytes;
    if (total > MAX_BYTES) throw new ByteLevelRuntimeError('BYTE_MODEL_TOO_LARGE', 400);
    files.push({ path: rel, ...item });
  }
  const unsigned:Omit<ByteLevelModelManifest,'manifestSha256'>={schemaVersion:1,modelFamily:'BOLMO',architecture:'byte-level',modelType:'bolmo',modelId:MODEL_ID,revision:input.revision,license:'Apache-2.0',retrievedAt:(input.now??(()=>new Date()))().toISOString(),files:sortFiles(files)};
  return validateByteLevelModelManifest({...unsigned,manifestSha256:computeByteLevelManifestSha256(unsigned)});
}
export async function verifyByteLevelModelSnapshot(dir: string, manifest: ByteLevelModelManifest): Promise<{ok:true;checkedFiles:number;totalBytes:number}> {
  const m = validateByteLevelModelManifest(manifest);
  const root = await modelRoot(dir);
  const currentPaths = await collectModelPaths(root, true);
  const expectedPaths = m.files.map((file) => file.path).sort((a, b) => a.localeCompare(b, 'en'));
  if (currentPaths.length !== expectedPaths.length || currentPaths.some((file, index) => file !== expectedPaths[index])) {
    throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_SET_MISMATCH', 409);
  }
  let total = 0;
  for (const file of m.files) {
    const absolute = path.resolve(root, file.path);
    if (!absolute.startsWith(root + path.sep)) throw new ByteLevelRuntimeError('BYTE_MODEL_PATH_ESCAPE', 400);
    const real = await realpath(absolute);
    if (!real.startsWith(root + path.sep)) throw new ByteLevelRuntimeError('BYTE_MODEL_PATH_ESCAPE', 400);
    const actual = await hashFile(absolute, Math.min(MAX_BYTES - total, file.bytes), file.bytes, true);
    if (actual.bytes !== file.bytes || actual.sha256 !== file.sha256) throw new ByteLevelRuntimeError('BYTE_MODEL_FILE_DIGEST_MISMATCH');
    total += actual.bytes;
  }
  return { ok: true, checkedFiles: m.files.length, totalBytes: total };
}
function inferenceEndpoint(raw:string, allowRemote:boolean, allowHosts:readonly string[], hasKey:boolean):string {
  let u:URL; try{u=new URL(raw);}catch{throw new ByteLevelRuntimeError('BYTE_RUNTIME_URL_INVALID');}
  if((u.protocol!=='http:'&&u.protocol!=='https:')||u.username||u.password||u.search||u.hash||u.pathname.split('/').includes('..')) throw new ByteLevelRuntimeError('BYTE_RUNTIME_URL_INVALID');
  const host=u.hostname.toLowerCase().replace(/^\[|\]$/gu,''), local=['localhost','127.0.0.1','::1'].includes(host);
  if(!local&&(!allowRemote||u.protocol!=='https:'||!allowHosts.some((h)=>h.toLowerCase()===host)||!hasKey)) throw new ByteLevelRuntimeError('BYTE_RUNTIME_REMOTE_HOST_DENIED');
  return u.toString().replace(/\/+$/u,'')+'/completions';
}
function getMetadata(req:GenerationRequest,key:string,fallback:string):string { const val=req.metadata?.[key]; return typeof val==='string'&&val.trim()&&val.length<=128?val.trim():fallback; }

export class ByteLevelInferenceAdapter implements InferenceAdapter {
  readonly descriptor:ModelDescriptor;
  private readonly endpoint:string; private readonly fetcher:typeof fetch; private readonly now:()=>number; private readonly manifest:ByteLevelModelManifest;
  private readonly maxInput:number; private readonly maxOutput:number; private readonly timeout:number;
  constructor(private readonly options:ByteLevelRuntimeOptions) {
    this.manifest=validateByteLevelModelManifest(options.manifest);
    this.endpoint=inferenceEndpoint(options.baseUrl,options.allowRemote===true,options.allowedHosts??[],Boolean(options.apiKey));
    this.fetcher=options.fetchImpl??fetch; this.now=options.now??Date.now;
    this.maxInput=options.maxInputBytes??16_384; this.maxOutput=options.maxOutputBytes??2_048; this.timeout=options.timeoutMs??30_000;
    const ctx=options.contextWindowBytes??32_768;
    if(!Number.isSafeInteger(this.maxInput)||this.maxInput<1||!Number.isSafeInteger(this.maxOutput)||this.maxOutput<1||!Number.isSafeInteger(ctx)||ctx<this.maxOutput||!Number.isSafeInteger(this.timeout)||this.timeout<100||this.timeout>120_000) throw new ByteLevelRuntimeError('BYTE_RUNTIME_LIMITS_INVALID');
    this.descriptor=Object.freeze({id:this.manifest.modelId,version:this.manifest.revision,provider:'local-byte-level',capabilities:['chat'] as const,contextWindow:ctx,maxOutputTokens:this.maxOutput,latencyClass:'DEEP',generationUnit:'byte',modelFamily:'BOLMO',modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256});
  }
  async generate(req:GenerationRequest):Promise<GenerationResult> {
    if(typeof req.prompt!=='string'||!req.prompt) throw new ByteLevelRuntimeError('BYTE_INPUT_EMPTY',400);
    const input=Buffer.from(req.prompt,'utf8'); if(input.toString('utf8')!==req.prompt) throw new ByteLevelRuntimeError('BYTE_INPUT_INVALID_UTF8',400);
    if(input.length>this.maxInput) throw new ByteLevelRuntimeError('BYTE_INPUT_TOO_LARGE',413);
    if(!Number.isSafeInteger(req.maxTokens)||req.maxTokens<1||req.maxTokens>this.maxOutput) throw new ByteLevelRuntimeError('BYTE_OUTPUT_LIMIT_INVALID',400);
    const traceId=getMetadata(req,'traceId',randomUUID()),tenantId=getMetadata(req,'tenantId',''),inputSha256=digest(input);
    if (!tenantId) throw new ByteLevelRuntimeError('BYTE_TENANT_ID_REQUIRED',403);
    const context:BytePolicyContext={traceId,tenantId,action:'isabella.byte_inference',modelId:this.manifest.modelId,modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256,inputSha256,inputBytes:input.length,maxOutputBytes:req.maxTokens};
    let decision:BytePolicyDecision; try{decision=await this.options.authorize(context);}catch{throw new ByteLevelRuntimeError('BYTE_POLICY_UNAVAILABLE');}
    if(!decision||typeof decision.decisionId!=='string'||!decision.decisionId||typeof decision.policyVersion!=='string') throw new ByteLevelRuntimeError('BYTE_POLICY_DECISION_INVALID');
    if(!decision.allowed) {
      try{await this.options.persistAudit({schema:'tamv.isabella.byte-inference.v1',event:'BYTE_INFERENCE_DENIED',traceId,tenantId,inputSha256,inputBytes:input.length,modelId:this.manifest.modelId,modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256,decisionId:decision.decisionId,policyVersion:decision.policyVersion,reasonCode:decision.reasonCode??'POLICY_DENY',at:new Date(this.now()).toISOString()});}catch (auditError) { void auditError; }
      throw new ByteLevelRuntimeError(decision.reasonCode??'BYTE_POLICY_DENIED',403);
    }
    let startReceipt:string;
    try{startReceipt=await this.options.persistAudit({schema:'tamv.isabella.byte-inference.v1',event:'BYTE_INFERENCE_STARTED',traceId,tenantId,inputSha256,inputBytes:input.length,modelId:this.manifest.modelId,modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256,maxOutputBytes:req.maxTokens,decisionId:decision.decisionId,policyVersion:decision.policyVersion,at:new Date(this.now()).toISOString()});}
    catch{throw new ByteLevelRuntimeError('BYTE_AUDIT_UNAVAILABLE_BEFORE_INFERENCE');}
    if(!startReceipt) throw new ByteLevelRuntimeError('BYTE_AUDIT_RECEIPT_INVALID');
    const began=this.now(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),this.timeout);
    try{
      const headers:Record<string,string>={'content-type':'application/json'}; if(this.options.apiKey) headers.authorization='Bearer '+this.options.apiKey;
      const response=await this.fetcher(this.endpoint,{method:'POST',headers,redirect:'error',body:JSON.stringify({model:this.manifest.modelId,prompt:req.prompt,max_tokens:req.maxTokens,temperature:req.temperature??0.2,stream:false}),signal:controller.signal});
      if(!response.ok) throw new ByteLevelRuntimeError('BYTE_RUNTIME_HTTP_'+response.status);
      const raw=await response.text(); if(Buffer.byteLength(raw,'utf8')>1_000_000) throw new ByteLevelRuntimeError('BYTE_RUNTIME_RESPONSE_TOO_LARGE',502);
      let data:unknown; try{data=JSON.parse(raw) as unknown;}catch{throw new ByteLevelRuntimeError('BYTE_RUNTIME_RESPONSE_INVALID_JSON',502);}
      if(!data||typeof data!=='object') throw new ByteLevelRuntimeError('BYTE_RUNTIME_RESPONSE_INVALID',502);
      const payload=data as {model?:unknown;choices?:Array<{text?:unknown;finish_reason?:unknown}>;usage?:{prompt_tokens?:unknown;completion_tokens?:unknown}};
      if(payload.model!==this.manifest.modelId) throw new ByteLevelRuntimeError('BYTE_RUNTIME_MODEL_MISMATCH',502);
      const choice=payload.choices?.[0]; if(typeof choice?.text!=='string'||!choice.text.trim()) throw new ByteLevelRuntimeError('BYTE_RUNTIME_EMPTY_OUTPUT',502);
      const output=Buffer.from(choice.text,'utf8'); if(output.length>this.maxOutput) throw new ByteLevelRuntimeError('BYTE_RUNTIME_OUTPUT_TOO_LARGE',502);
      const latencyMs=Math.max(0,this.now()-began);
      const endReceipt=await this.options.persistAudit({schema:'tamv.isabella.byte-inference.v1',event:'BYTE_INFERENCE_COMPLETED',traceId,tenantId,inputSha256,inputBytes:input.length,outputSha256:digest(output),outputBytes:output.length,modelId:this.manifest.modelId,modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256,decisionId:decision.decisionId,policyVersion:decision.policyVersion,startedEvidenceId:startReceipt,latencyMs,at:new Date(this.now()).toISOString()});
      if(!endReceipt) throw new ByteLevelRuntimeError('BYTE_AUDIT_RECEIPT_INVALID');
      const inUse=Number(payload.usage?.prompt_tokens),outUse=Number(payload.usage?.completion_tokens);
      return {modelId:this.manifest.modelId,text:choice.text,inputTokens:Number.isSafeInteger(inUse)&&inUse>=0?inUse:input.length,outputTokens:Number.isSafeInteger(outUse)&&outUse>=0?outUse:output.length,inputBytes:input.length,outputBytes:output.length,latencyMs,finishReason:choice.finish_reason==='length'?'length':'stop',auditEvidenceId:endReceipt,modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256};
    }catch(error){
      const code=error instanceof ByteLevelRuntimeError?error.code:controller.signal.aborted?'BYTE_RUNTIME_TIMEOUT':'BYTE_RUNTIME_UNAVAILABLE';
      const status=error instanceof ByteLevelRuntimeError?error.status:503;
      try{await this.options.persistAudit({schema:'tamv.isabella.byte-inference.v1',event:'BYTE_INFERENCE_FAILED',traceId,tenantId,inputSha256,inputBytes:input.length,modelId:this.manifest.modelId,modelRevision:this.manifest.revision,modelManifestSha256:this.manifest.manifestSha256,startedEvidenceId:startReceipt,errorCode:code,at:new Date(this.now()).toISOString()});}catch (auditError) { void auditError; }
      throw new ByteLevelRuntimeError(code,status);
    }finally{clearTimeout(timer);}
  }
}
