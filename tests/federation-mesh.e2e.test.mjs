import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdir, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMeshNode } from '../services/federation-node/src/mesh.mjs';

function publicRaw(key) {
  const der = key.export({ format: 'der', type: 'spki' });
  return der.subarray(der.length - 32).toString('base64url');
}

function privatePem(key) {
  return key.export({ format: 'pem', type: 'pkcs8' });
}

test('7 nodos federativos aceptan cadenas independientes por origen y alcanzan quorum 4/7', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tamv-hepta-mesh-'));
  const manifest = { schema: 'TAMV-FEDERATION-MESH-MANIFEST-V1', version: '1.0.0', quorum: 4, federationCount: 7, nodes: [] };
  const keys = new Map();

  for (let index = 1; index <= 7; index += 1) {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const nodeId = 'f' + index + '-node';
    keys.set(nodeId, privateKey);
    manifest.nodes.push({
      nodeId,
      federationCode: 'F' + index,
      publicKey: publicRaw(publicKey),
      endpoint: 'http://127.0.0.1:' + (30_000 + index),
    });
  }

  const manifestPath = join(root, 'manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest));
  const nodes = [];

  try {
    for (let index = 1; index <= 7; index += 1) {
      const nodeId = 'f' + index + '-node';
      const privateKeyFile = join(root, nodeId + '.pem');
      await writeFile(privateKeyFile, privatePem(keys.get(nodeId)), { mode: 0o600 });
      nodes.push(await createMeshNode({
        nodeId,
        federationCode: 'F' + index,
        port: 30_000 + index,
        bindHost: '127.0.0.1',
        manifestPath,
        privateKeyPath: privateKeyFile,
        ledgerPath: join(root, nodeId + '.jsonl'),
        quorum: 4,
        allowInsecureHttp: true,
      }));
    }

    const [f1, f2] = await Promise.all([
      nodes[0].broadcast('federation.test.f1', { message: 'F1 online' }),
      nodes[1].broadcast('federation.test.f2', { message: 'F2 online' }),
    ]);

    assert.equal(f1.committed, true);
    assert.equal(f2.committed, true);
    assert.equal(f1.acknowledgements, 7);
    assert.equal(f2.acknowledgements, 7);

    for (let index = 1; index <= 7; index += 1) {
      const health = await fetch('http://127.0.0.1:' + (30_000 + index) + '/v1/mesh/health').then((response) => response.json());
      assert.equal(health.heads['f1-node'].sequence, 1);
      assert.equal(health.heads['f1-node'].digest, f1.eventDigest);
      assert.equal(health.heads['f2-node'].sequence, 1);
      assert.equal(health.heads['f2-node'].digest, f2.eventDigest);
    }
  } finally {
    await Promise.all(nodes.map((node) => node.close()));
  }
});
