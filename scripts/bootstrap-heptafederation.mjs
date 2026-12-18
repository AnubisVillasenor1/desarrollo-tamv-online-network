#!/usr/bin/env node
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { access, chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { parseFederationRegistry } from '../lib/federation/canonical-registry.ts';

const { Pool } = pg;
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const registry = parseFederationRegistry(
  JSON.parse(readFileSync(join(repoRoot, 'config/federations/registry.v2.json'), 'utf8')),
);
const PROFILE_ID = 'tamv-hepta-operational-v2';
if (registry.profileId !== PROFILE_ID) throw new Error('FEDERATION_PROFILE_ID_MISMATCH');
const FEDERATIONS = registry.federations.map((federation) => federation.code);
const outputDirectory = resolve(process.env.TAMV_FEDERATION_NODE_KEY_DIR ?? './secrets/federation-nodes');
const manifestPath = resolve(process.env.TAMV_FEDERATION_MESH_MANIFEST_FILE ?? join(outputDirectory, 'manifest.json'));
const databaseUrl = process.env.DATABASE_URL?.trim();
const registeredBy = process.env.TAMV_FEDERATION_BOOTSTRAP_USER_ID?.trim();
const overwrite = process.argv.includes('--overwrite');

if (!databaseUrl) throw new Error('DATABASE_URL_REQUIRED');
if (!registeredBy) throw new Error('TAMV_FEDERATION_BOOTSTRAP_USER_ID_REQUIRED');

const names = Object.fromEntries(
  registry.federations.map((federation) => [federation.code, federation.name]),
);

function publicKeyBytes(key) {
  const der = key.export({ format: 'der', type: 'spki' });
  return Buffer.from(der.subarray(der.length - 32));
}

async function loadOrCreateKey(file) {
  if (!overwrite) {
    try {
      return createPrivateKey(await readFile(file));
    } catch {
      // Create below.
    }
  }
  const { privateKey } = generateKeyPairSync('ed25519');
  await writeFile(file, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
  await chmod(file, 0o600);
  return privateKey;
}

await mkdir(outputDirectory, { recursive: true, mode: 0o700 });

const pool = new Pool({ connectionString: databaseUrl, max: 2 });
const client = await pool.connect();

try {
  await client.query('BEGIN');
  const profile = await client.query(
    'SELECT profile_id, version, status FROM public.tamv_federation_profiles WHERE profile_id = $1 FOR KEY SHARE',
    [PROFILE_ID],
  );
  if (profile.rows[0]?.status !== 'active') throw new Error('FEDERATION_PROFILE_NOT_ACTIVE');

  const domainRows = await client.query(
    'SELECT federation_code, status FROM public.tamv_federation_domains WHERE profile_id = $1 ORDER BY federation_code',
    [PROFILE_ID],
  );
  const activeCodes = domainRows.rows.filter((row) => row.status === 'active').map((row) => row.federation_code);
  if (activeCodes.length !== 7 || activeCodes.some((code) => !FEDERATIONS.includes(code))) {
    throw new Error('FEDERATION_DOMAIN_COVERAGE_INVALID');
  }

  const nodes = [];
  for (const federationCode of FEDERATIONS) {
    const nodeId = process.env['TAMV_' + federationCode + '_NODE_ID'] ??
      (federationCode === 'F5' ? 'tamv-f5-isabella-01' : 'tamv-' + federationCode.toLowerCase() + '-node-01');
    const privateKeyFile = join(outputDirectory, nodeId + '.ed25519.pem');
    const privateKey = await loadOrCreateKey(privateKeyFile);
    if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('NODE_PRIVATE_KEY_MUST_BE_ED25519');
    const publicKey = publicKeyBytes(createPublicKey(privateKey));
    const publicKeyBase64url = publicKey.toString('base64url');
    const keyThumbprint = createHash('sha256').update(publicKey).digest('hex');

    const existing = await client.query(
      'SELECT federation_code, key_thumbprint, status FROM public.tamv_federation_nodes WHERE profile_id = $1 AND node_id = $2 FOR KEY SHARE',
      [PROFILE_ID, nodeId],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].key_thumbprint !== keyThumbprint || existing.rows[0].federation_code !== federationCode) {
        throw new Error('NODE_EXISTING_IDENTITY_MISMATCH:' + nodeId);
      }
      if (existing.rows[0].status !== 'active') throw new Error('NODE_REVOKED:' + nodeId);
    } else {
      await client.query(
        `INSERT INTO public.tamv_federation_nodes
          (profile_id, federation_code, node_id, public_key, key_thumbprint, capabilities, agent_version, registered_by)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8)`,
        [
          PROFILE_ID,
          federationCode,
          nodeId,
          publicKey,
          keyThumbprint,
          JSON.stringify({ mesh: true, tasks: ['runtime.health', 'federation.echo'] }),
          '1.1.0',
          registeredBy,
        ],
      );
    }

    nodes.push({
      nodeId,
      federationCode,
      name: names[federationCode],
      publicKey: publicKeyBase64url,
      keyThumbprint,
      endpoint: process.env['TAMV_MESH_ENDPOINT_' + federationCode] ??
        'http://tamv-node-' + federationCode.toLowerCase() + ':8080',
      privateKeyFile,
    });
  }

  await client.query(
    `INSERT INTO public.tamv_federation_event_heads (profile_id, federation_code)
     SELECT $1, federation_code
       FROM public.tamv_federation_domains
      WHERE profile_id = $1
     ON CONFLICT DO NOTHING`,
    [PROFILE_ID],
  );

  await client.query('COMMIT');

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
    status: 'activated',
    profileId: PROFILE_ID,
    federationCount: 7,
    quorum: 4,
    manifestPath,
    nodes: nodes.map((node) => ({
      nodeId: node.nodeId,
      federationCode: node.federationCode,
      keyThumbprint: node.keyThumbprint,
      privateKeyFile: node.privateKeyFile,
      endpoint: node.endpoint,
    })),
  }, null, 2) + '\n');
} catch (error) {
  try { await client.query('ROLLBACK'); } catch {}
  process.stderr.write((error instanceof Error ? error.message : 'HEPTAFEDERATION_BOOTSTRAP_FAILED') + '\n');
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
