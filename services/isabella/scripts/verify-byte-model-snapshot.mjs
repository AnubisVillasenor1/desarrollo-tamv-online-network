#!/usr/bin/env node
import { writeFile, chmod } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildByteLevelModelManifest, loadByteLevelModelManifest, verifyByteLevelModelSnapshot } from '../src/inference/byte-level-runtime.ts';
const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
async function main() {
  const dir = arg('--model-dir');
  if (!dir) throw new Error('MODEL_DIR_REQUIRED');
  if (process.argv.includes('--check')) {
    const manifestPath = arg('--manifest');
    if (!manifestPath) throw new Error('MANIFEST_REQUIRED');
    const manifest = await loadByteLevelModelManifest(manifestPath);
    const result = await verifyByteLevelModelSnapshot(dir, manifest);
    console.log(JSON.stringify({ ok: true, modelId: manifest.modelId, revision: manifest.revision, manifestSha256: manifest.manifestSha256, ...result, productionApproved: false }, null, 2));
    return;
  }
  const modelId = arg('--model-id'), revision = arg('--revision'), outputPath = arg('--output');
  if (!modelId || !revision || !outputPath) throw new Error('MODEL_ID_REVISION_OUTPUT_REQUIRED');
  const manifest = await buildByteLevelModelManifest({ modelDir: dir, modelId, revision });
  const output = path.resolve(outputPath);
  await writeFile(output, JSON.stringify(manifest, null, 2) + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  await chmod(output, 0o600);
  console.log(JSON.stringify({ ok: true, modelId: manifest.modelId, revision, manifestSha256: manifest.manifestSha256, files: manifest.files.length, totalBytes: manifest.files.reduce((n, f) => n + f.bytes, 0), output: path.basename(output), productionApproved: false }, null, 2));
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main().catch((e) => { console.error('BYTE_MODEL_MANIFEST_ERROR: ' + (e instanceof Error ? (e.code ?? e.message) : 'UNKNOWN')); process.exitCode = 1; });
