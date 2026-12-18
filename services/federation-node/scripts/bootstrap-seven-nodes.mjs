#!/usr/bin/env node
import { createHash, generateKeyPairSync } from 'node:crypto';
import { access, chmod, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const outputDirectory = resolve(process.argv[2] ?? './secrets/federation-nodes');
const manifestPath = resolve(process.argv[3] ?? './secrets/federation-nodes/manifest.json');
const overwrite = process.argv.includes('--overwrite');
const federations = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];
const names = {
  F1: 'Identidad y Soberanía',
  F2: 'Gobernanza y Políticas',
  F3: 'Cómputo e Infraestructura',
  F4: 'Conocimiento y Memoria',
  F5: 'Sistemas Cognitivos',
  F6: 'Red y Economía',
  F7: 'Aplicaciones e Interacción',
};
const endpointFor = (code) =>
  process.env['TAMV_MESH_ENDPOINT_' + code] ?? 'http://tamv-node-' + code.toLowerCase() + ':8080';

await mkdir(outputDirectory, { recursive: true, mode: 0o700 });

const nodes = [];
for (const federationCode of federations) {
  const nodeId = process.env['TAMV_' + federationCode + '_NODE_ID'] ??
    (federationCode === 'F5'
      ? 'tamv-f5-isabella-01'
      : 'tamv-' + federationCode.toLowerCase() + '-node-01');
  const privateKeyFile = join(outputDirectory, nodeId + '.ed25519.pem');

  if (!overwrite) {
    try {
      await access(privateKeyFile);
      throw new Error('IDENTITY_EXISTS:' + privateKeyFile);
    } catch (error) {
      if (String(error?.message ?? '').startsWith('IDENTITY_EXISTS:')) throw error;
    }
  }

  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const privatePem = privateKey.export({ format: 'pem', type: 'pkcs8' });
  const publicDer = publicKey.export({ format: 'der', type: 'spki' });
  const rawPublicKey = publicDer.subarray(publicDer.length - 32);
  const publicKeyBase64url = rawPublicKey.toString('base64url');
  const keyThumbprint = createHash('sha256').update(rawPublicKey).digest('hex');

  await writeFile(privateKeyFile, privatePem, { mode: 0o600 });
  await chmod(privateKeyFile, 0o600);

  nodes.push({
    nodeId,
    federationCode,
    name: names[federationCode],
    publicKey: publicKeyBase64url,
    keyThumbprint,
    endpoint: endpointFor(federationCode),
    privateKeyFile,
  });
}

const manifest = {
  schema: 'TAMV-FEDERATION-MESH-MANIFEST-V1',
  version: '1.0.0',
  quorum: 4,
  federationCount: 7,
  nodes: nodes.map(({ privateKeyFile, ...node }) => node),
};

await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600 });
await chmod(manifestPath, 0o600);

process.stdout.write(JSON.stringify({
  manifestPath,
  quorum: manifest.quorum,
  nodes: nodes.map((node) => ({
    nodeId: node.nodeId,
    federationCode: node.federationCode,
    keyThumbprint: node.keyThumbprint,
    privateKeyFile: node.privateKeyFile,
    endpoint: node.endpoint,
  })),
}, null, 2) + '\n');
