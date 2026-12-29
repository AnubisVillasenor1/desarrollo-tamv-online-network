#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { loadByteLevelModelManifest, verifyByteLevelModelSnapshot } from '../src/inference/byte-level-runtime.ts';
async function main() {
  if (process.env.ISABELLA_BYTE_RUNTIME_ENABLED !== 'true') throw new Error('BYTE_RUNTIME_DISABLED');
  const dir = process.env.ISABELLA_BYTE_RUNTIME_MODEL_DIR?.trim(), manifestPath = process.env.ISABELLA_BYTE_RUNTIME_MANIFEST_FILE?.trim();
  const port = Number(process.env.ISABELLA_BYTE_RUNTIME_PORT || 8089), bin = process.env.ISABELLA_VLLM_BIN?.trim() || 'vllm';
  if (!dir || !manifestPath) throw new Error('MODEL_DIR_AND_MANIFEST_REQUIRED');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('PORT_INVALID');
  const host = (process.env.ISABELLA_BYTE_RUNTIME_BIND_HOST || '127.0.0.1').trim();
  if (!['127.0.0.1', '::1', 'localhost'].includes(host)) throw new Error('BIND_HOST_MUST_BE_LOOPBACK');
  const manifest = await loadByteLevelModelManifest(manifestPath), verified = await verifyByteLevelModelSnapshot(dir, manifest);
  console.log(JSON.stringify({ event: 'BYTE_MODEL_SNAPSHOT_VERIFIED', modelId: manifest.modelId, revision: manifest.revision, manifestSha256: manifest.manifestSha256, checkedFiles: verified.checkedFiles, totalBytes: verified.totalBytes, productionApproved: false }));
  const trustRemoteCode = process.env.ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE === 'true';
  if (trustRemoteCode && process.env.ISABELLA_BYTE_RUNTIME_TRUST_REMOTE_CODE_ACK !== manifest.manifestSha256) {
    throw new Error('BYTE_REMOTE_CODE_ACK_REQUIRED');
  }
  const args = ['serve', path.resolve(dir), '--served-model-name', manifest.modelId, '--host', host, '--port', String(port)];
  if (trustRemoteCode) args.push('--trust-remote-code');
  const child = spawn(bin, args, { stdio: 'inherit', shell: false, env: process.env });
  const forward = (signal) => { if (!child.killed) child.kill(signal); };
  process.on('SIGINT', () => forward('SIGINT')); process.on('SIGTERM', () => forward('SIGTERM'));
  child.on('error', () => { process.exitCode = 1; });
  child.on('exit', (code, signal) => { process.exitCode = code ?? (signal ? 1 : 0); });
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((e) => { console.error('BYTE_RUNTIME_START_DENIED: ' + (e instanceof Error ? (e.code ?? e.message) : 'UNKNOWN')); process.exitCode = 1; });
