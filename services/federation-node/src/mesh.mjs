import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, verify } from 'node:crypto';
import { createServer } from 'node:http';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const DOMAIN = 'TAMV:FEDERATION-MESH:EVENT:V1';
const REQUEST_DOMAIN = 'TAMV:FEDERATION-MESH:REQUEST:V1';
const FEDS = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7'];
const MAX_BODY = 64 * 1024;
const CLOCK_SKEW = 120_000;
const NONCE_TTL = 10 * 60_000;
const MAX_EVENTS = 10_000;

function b64url(buf) {
  return Buffer.from(buf).toString('base64url');
}

function fromB64(value) {
  const decoded = Buffer.from(value, 'base64url');
  if (decoded.toString('base64url') !== value) throw new Error('BASE64URL_NON_CANONICAL');
  return decoded;
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function canonical(value) {
  const normalize = (input) => {
    if (Array.isArray(input)) return input.map(normalize);
    if (input && typeof input === 'object') {
      return Object.fromEntries(Object.keys(input).sort().map((key) => [key, normalize(input[key])]));
    }
    return input;
  };
  return JSON.stringify(normalize(value));
}

function rawPublicKeyFromKey(key) {
  const der = key.export({ format: 'der', type: 'spki' });
  return Buffer.from(der.subarray(der.length - 32));
}

function publicKeyObject(rawKey) {
  return createPublicKey({
    key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), rawKey]),
    format: 'der',
    type: 'spki',
  });
}

function eventSigningBytes(event) {
  return Buffer.from([
    DOMAIN,
    event.eventId,
    event.originNodeId,
    event.originFederation,
    String(event.originSequence),
    event.createdAt,
    event.previousDigest,
    event.eventType,
    sha256(canonical(event.payload)),
  ].join('\n'), 'utf8');
}

function signEvent(privateKey, event) {
  return b64url(sign(null, eventSigningBytes(event), privateKey));
}

function verifyEvent(publicRawKey, event) {
  try {
    const signature = fromB64(event.signature);
    return signature.length === 64 &&
      verify(null, eventSigningBytes(event), publicKeyObject(publicRawKey), signature);
  } catch {
    return false;
  }
}

function requestSigningBytes({ method, path, timestamp, nonce, nodeId, bodySha256 }) {
  return Buffer.from([
    REQUEST_DOMAIN,
    method.toUpperCase(),
    path,
    timestamp,
    nonce,
    nodeId,
    bodySha256,
  ].join('\n'), 'utf8');
}

function signRequest(privateKey, fields, rawBody) {
  return b64url(sign(null, requestSigningBytes({ ...fields, bodySha256: sha256(rawBody) }), privateKey));
}

function verifyRequest(publicRawKey, fields, rawBody, signature) {
  try {
    const decoded = fromB64(signature);
    if (decoded.length !== 64) return false;
    return verify(
      null,
      requestSigningBytes({ ...fields, bodySha256: sha256(rawBody) }),
      publicKeyObject(publicRawKey),
      decoded,
    );
  } catch {
    return false;
  }
}

export async function loadManifest(path) {
  const parsed = JSON.parse(await readFile(path, 'utf8'));
  if (parsed?.schema !== 'TAMV-FEDERATION-MESH-MANIFEST-V1' || !Array.isArray(parsed.nodes) || parsed.nodes.length !== 7) {
    throw new Error('MESH_MANIFEST_MUST_DECLARE_7_NODES');
  }

  const nodeIds = new Set();
  const federations = new Set();

  for (const node of parsed.nodes) {
    if (!node || typeof node.nodeId !== 'string' || typeof node.federationCode !== 'string' ||
        typeof node.publicKey !== 'string' || typeof node.endpoint !== 'string') {
      throw new Error('MESH_MANIFEST_NODE_INVALID');
    }
    if (!FEDS.includes(node.federationCode)) throw new Error('MESH_MANIFEST_FEDERATION_INVALID');
    if (nodeIds.has(node.nodeId) || federations.has(node.federationCode)) {
      throw new Error('MESH_MANIFEST_DUPLICATE');
    }
    nodeIds.add(node.nodeId);
    federations.add(node.federationCode);
    if (fromB64(node.publicKey).length !== 32) throw new Error('MESH_PUBLIC_KEY_INVALID');
    if (!/^https?:\/\//u.test(node.endpoint)) throw new Error('MESH_ENDPOINT_INVALID');
  }

  return Object.freeze({
    schema: parsed.schema,
    version: parsed.version ?? '1.0.0',
    quorum: Number.isInteger(parsed.quorum) ? parsed.quorum : 4,
    nodes: parsed.nodes.map((node) => Object.freeze({ ...node })),
  });
}

export async function createMeshNode({
  nodeId,
  federationCode,
  port,
  bindHost = '0.0.0.0',
  manifestPath,
  privateKeyPath,
  ledgerPath,
  quorum = 4,
  allowInsecureHttp = false,
}) {
  const manifest = await loadManifest(manifestPath);
  const local = manifest.nodes.find((node) => node.nodeId === nodeId && node.federationCode === federationCode);
  if (!local) throw new Error('MESH_LOCAL_NODE_NOT_IN_MANIFEST');
  if (manifest.quorum !== quorum) throw new Error('MESH_QUORUM_CONFIG_MISMATCH');

  const privateKey = createPrivateKey(await readFile(privateKeyPath));
  if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('MESH_PRIVATE_KEY_MUST_BE_ED25519');
  const localPublic = b64url(rawPublicKeyFromKey(createPublicKey(privateKey)));
  if (localPublic !== local.publicKey) throw new Error('MESH_PRIVATE_KEY_DOES_NOT_MATCH_MANIFEST');

  if (!allowInsecureHttp && manifest.nodes.some((node) => new URL(node.endpoint).protocol !== 'https:')) {
    throw new Error('MESH_HTTPS_REQUIRED');
  }

  await mkdir(dirname(ledgerPath), { recursive: true, mode: 0o700 });
  const seenNonces = new Map();
  const seenEvents = new Map();
  const heads = new Map();
  let localSequence = 0;

  try {
    const existing = await readFile(ledgerPath, 'utf8');
    for (const line of existing.split('\n').filter(Boolean)) {
      const event = JSON.parse(line);
      localSequence = Math.max(localSequence, Number(event.sequence) || 0);
      heads.set(event.originNodeId, {
        digest: event.eventDigest,
        sequence: Number(event.originSequence) || 0,
      });
      seenEvents.set(event.eventId, event.eventDigest);
    }
  } catch (error) {
    // Only a genuinely absent ledger is a new ledger. Permission errors and
    // malformed JSON must stop startup; silently resetting the chain would
    // hide evidence loss and make subsequent chain state unreliable.
    if (error?.code !== 'ENOENT') throw error;
  }

  const pruneCaches = () => {
    const now = Date.now();
    for (const [key, expiresAt] of seenNonces) {
      if (expiresAt <= now) seenNonces.delete(key);
    }
    while (seenEvents.size > MAX_EVENTS) {
      seenEvents.delete(seenEvents.keys().next().value);
    }
  };

  async function appendEvent(event) {
    const expected = heads.get(event.originNodeId) ?? { digest: '0'.repeat(64), sequence: 0 };
    if (event.previousDigest !== expected.digest || Number(event.originSequence) !== expected.sequence + 1) {
      throw new Error('MESH_ORIGIN_CHAIN_MISMATCH');
    }

    const eventDigest = sha256(canonical(event));
    const stored = {
      ...event,
      sequence: localSequence + 1,
      eventDigest,
    };

    await appendFile(ledgerPath, JSON.stringify(stored) + '\n', { mode: 0o600 });
    localSequence += 1;
    heads.set(event.originNodeId, { digest: eventDigest, sequence: Number(event.originSequence) });
    seenEvents.set(event.eventId, eventDigest);
    pruneCaches();
    return stored;
  }

  async function readJson(request) {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > MAX_BODY) throw new Error('BODY_TOO_LARGE');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  function sendJson(response, status, payload) {
    const body = JSON.stringify(payload);
    response.writeHead(status, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    response.end(body);
  }

  async function sendPeer(peer, event) {
    const target = new URL('/v1/mesh/events', peer.endpoint);
    if (target.protocol !== 'https:' && !allowInsecureHttp) throw new Error('MESH_PEER_HTTP_FORBIDDEN');

    const rawBody = JSON.stringify(event);
    const timestamp = String(Date.now());
    const nonce = randomBytes(24).toString('base64url');
    const signature = signRequest(privateKey, {
      method: 'POST',
      path: target.pathname,
      timestamp,
      nonce,
      nodeId,
    }, rawBody);

    const response = await fetch(target, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        'x-tamv-node-id': nodeId,
        'x-tamv-timestamp': timestamp,
        'x-tamv-nonce': nonce,
        'x-tamv-signature': signature,
      },
      body: rawBody,
      signal: AbortSignal.timeout(5_000),
    });
    const text = await response.text();
    return { ok: response.ok, status: response.status, data: JSON.parse(text) };
  }

  async function receiveEvent(request, response, rawBody) {
    pruneCaches();

    const peerId = String(request.headers['x-tamv-node-id'] ?? '');
    const timestamp = String(request.headers['x-tamv-timestamp'] ?? '');
    const nonce = String(request.headers['x-tamv-nonce'] ?? '');
    const signature = String(request.headers['x-tamv-signature'] ?? '');
    const peer = manifest.nodes.find((node) => node.nodeId === peerId);

    if (!peer) return sendJson(response, 401, { ok: false, error: 'MESH_UNKNOWN_NODE' });
    if (!/^\d{13}$/u.test(timestamp) || Math.abs(Date.now() - Number(timestamp)) > CLOCK_SKEW) {
      return sendJson(response, 401, { ok: false, error: 'MESH_CLOCK_SKEW' });
    }
    if (!/^[A-Za-z0-9_-]{16,128}$/u.test(nonce)) {
      return sendJson(response, 401, { ok: false, error: 'MESH_NONCE_INVALID' });
    }

    const nonceKey = peerId + ':' + nonce;
    if (seenNonces.has(nonceKey)) return sendJson(response, 409, { ok: false, error: 'MESH_REPLAY' });

    const publicRaw = fromB64(peer.publicKey);
    if (!verifyRequest(publicRaw, {
      method: request.method,
      path: '/v1/mesh/events',
      timestamp,
      nonce,
      nodeId: peerId,
    }, rawBody, signature)) {
      return sendJson(response, 401, { ok: false, error: 'MESH_SIGNATURE_INVALID' });
    }

    // Do not let unauthenticated traffic consume anti-replay state.
    seenNonces.set(nonceKey, Date.now() + NONCE_TTL);

    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return sendJson(response, 400, { ok: false, error: 'MESH_JSON_INVALID' });
    }

    if (!event || typeof event !== 'object' || Array.isArray(event)) {
      return sendJson(response, 422, { ok: false, error: 'MESH_EVENT_SCHEMA_INVALID' });
    }
    if (!/^[0-9a-f]{32}$/u.test(String(event.eventId ?? '')) ||
        !/^[0-9a-f]{64}$/u.test(String(event.previousDigest ?? '')) ||
        !Number.isSafeInteger(event.originSequence) || event.originSequence < 1 ||
        typeof event.createdAt !== 'string' || !Number.isFinite(Date.parse(event.createdAt)) ||
        Math.abs(Date.now() - Date.parse(event.createdAt)) > CLOCK_SKEW ||
        typeof event.eventType !== 'string' || event.eventType.length < 1 || event.eventType.length > 96 ||
        !event.payload || typeof event.payload !== 'object' || Array.isArray(event.payload) ||
        Buffer.byteLength(canonical(event.payload), 'utf8') > MAX_BODY) {
      return sendJson(response, 422, { ok: false, error: 'MESH_EVENT_SCHEMA_INVALID' });
    }

    if (event.originNodeId !== peerId || event.originFederation !== peer.federationCode) {
      return sendJson(response, 403, { ok: false, error: 'MESH_ORIGIN_MISMATCH' });
    }
    if (!event.eventId || !event.signature || !verifyEvent(publicRaw, event)) {
      return sendJson(response, 401, { ok: false, error: 'MESH_EVENT_SIGNATURE_INVALID' });
    }

    const existing = seenEvents.get(event.eventId);
    if (existing) return sendJson(response, 200, {
      ok: true,
      duplicate: true,
      eventDigest: existing,
      sequence: localSequence,
    });

    const expectedHead = heads.get(event.originNodeId) ?? { digest: '0'.repeat(64), sequence: 0 };
    if (event.previousDigest !== expectedHead.digest || Number(event.originSequence) !== expectedHead.sequence + 1) {
      return sendJson(response, 409, {
        ok: false,
        error: 'MESH_CHAIN_HEAD_MISMATCH',
        expected: { digest: expectedHead.digest, sequence: expectedHead.sequence + 1 },
        received: { digest: event.previousDigest, sequence: event.originSequence },
      });
    }

    const stored = await appendEvent(event);
    return sendJson(response, 202, {
      ok: true,
      duplicate: false,
      eventDigest: stored.eventDigest,
      sequence: stored.sequence,
    });
  }

  const server = createServer(async (request, response) => {
    try {
      if (request.method === 'GET' && request.url === '/v1/mesh/health') {
        return sendJson(response, 200, {
          ok: true,
          nodeId,
          federationCode,
          localSequence,
          heads: Object.fromEntries(heads),
          headsDigest: sha256(canonical(Object.fromEntries(heads))),
        });
      }

      if (request.method === 'GET' && request.url === '/v1/mesh/events') {
        return sendJson(response, 200, {
          ok: true,
          nodeId,
          federationCode,
          localSequence,
          heads: Object.fromEntries(heads),
          events: [...seenEvents.entries()].map(([eventId, eventDigest]) => ({ eventId, eventDigest })),
        });
      }

      if (request.method === 'POST' && request.url === '/v1/mesh/events') {
        const body = await readJson(request);
        return receiveEvent(request, response, body);
      }

      return sendJson(response, 404, { ok: false, error: 'NOT_FOUND' });
    } catch (error) {
      return sendJson(response, 400, {
        ok: false,
        error: error instanceof Error ? error.message : 'MESH_ERROR',
      });
    }
  });

  await new Promise((resolve) => server.listen(port, bindHost, resolve));

  async function broadcast(eventType, payload) {
    const current = heads.get(nodeId) ?? { digest: '0'.repeat(64), sequence: 0 };
    const event = {
      eventId: randomBytes(16).toString('hex'),
      originNodeId: nodeId,
      originFederation: federationCode,
      originSequence: current.sequence + 1,
      createdAt: new Date().toISOString(),
      previousDigest: current.digest,
      eventType,
      payload,
    };
    event.signature = signEvent(privateKey, event);

    const local = await appendEvent(event);
    let acknowledgements = 1;
    const results = [];

    for (const peer of manifest.nodes) {
      if (peer.nodeId === nodeId) continue;
      try {
        const result = await sendPeer(peer, event);
        if (result.ok) {
          acknowledgements += 1;
          results.push({ nodeId: peer.nodeId, ok: true, status: result.status });
        } else {
          results.push({ nodeId: peer.nodeId, ok: false, status: result.status, error: result.data?.error });
        }
      } catch (error) {
        results.push({
          nodeId: peer.nodeId,
          ok: false,
          error: error instanceof Error ? error.message : 'transport',
        });
      }
    }

    return {
      eventId: local.eventId,
      eventDigest: local.eventDigest,
      acknowledgements,
      quorum,
      committed: acknowledgements >= quorum,
      results,
    };
  }

  return {
    server,
    manifest,
    nodeId,
    federationCode,
    broadcast,
    address: () => 'http://' + bindHost + ':' + port,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
