import { afterEach, describe, expect, it } from 'vitest';
import { chmod, mkdtemp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  buildByteLevelModelManifest,
  verifyByteLevelModelSnapshot,
} from '../../src/inference/byte-level-runtime';

const roots: string[] = [];

async function createSnapshot() {
  const parent = await mkdtemp(path.join(tmpdir(), 'tamv-byte-model-test-'));
  roots.push(parent);
  const root = path.join(parent, 'snapshot');
  await mkdir(root, { mode: 0o700 });
  await writeFile(path.join(root, 'config.json'), JSON.stringify({ model_type: 'bolmo' }), { mode: 0o600 });
  await writeFile(path.join(root, 'model.safetensors'), Buffer.from('fixture-weights'), { mode: 0o600 });
  const manifest = await buildByteLevelModelManifest({
    modelDir: root,
    modelId: 'allenai/Bolmo-1B',
    revision: 'a'.repeat(40),
    now: () => new Date('2026-12-27T00:00:00.000Z'),
  });
  return { parent, root, manifest };
}

async function makeReadOnly(directory: string): Promise<void> {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await makeReadOnly(absolute);
      await chmod(absolute, 0o555);
    } else {
      await chmod(absolute, 0o444);
    }
  }
  await chmod(directory, 0o555);
}

async function makeWritable(directory: string): Promise<void> {
  await chmod(directory, 0o700).catch(() => undefined);
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await makeWritable(absolute);
    else await chmod(absolute, 0o600).catch(() => undefined);
  }
}

afterEach(async () => {
  for (const root of roots.splice(0)) {
    await makeWritable(root).catch(() => undefined);
    await rm(root, { recursive: true, force: true });
  }
});

describe('byte-level model snapshot verification', () => {
  it('rejects writable snapshots and accepts a read-only verified snapshot', async () => {
    const { root, manifest } = await createSnapshot();
    await expect(verifyByteLevelModelSnapshot(root, manifest))
      .rejects.toMatchObject({ code: 'BYTE_MODEL_TREE_MUTABLE' });

    await makeReadOnly(root);
    await expect(verifyByteLevelModelSnapshot(root, manifest)).resolves.toMatchObject({
      ok: true,
      checkedFiles: 2,
      totalBytes: Buffer.byteLength(JSON.stringify({ model_type: 'bolmo' })) + Buffer.byteLength('fixture-weights'),
    });
  });

  it('detects model-file changes against the pinned manifest', async () => {
    const { root, manifest } = await createSnapshot();
    await makeReadOnly(root);
    await chmod(path.join(root, 'model.safetensors'), 0o600);
    await writeFile(path.join(root, 'model.safetensors'), Buffer.from('tampered-weights'));
    await chmod(path.join(root, 'model.safetensors'), 0o444);
    await expect(verifyByteLevelModelSnapshot(root, manifest))
      .rejects.toMatchObject({ code: 'BYTE_MODEL_FILE_DIGEST_MISMATCH' });
  });
});

  it('rejects files added after manifest generation', async () => {
    const { root, manifest } = await createSnapshot();
    await writeFile(path.join(root, 'unexpected.py'), 'unmanifested code', { mode: 0o600 });
    await makeReadOnly(root);
    await expect(verifyByteLevelModelSnapshot(root, manifest))
      .rejects.toMatchObject({ code: 'BYTE_MODEL_FILE_SET_MISMATCH' });
  });
