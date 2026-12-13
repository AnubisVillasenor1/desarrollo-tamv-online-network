#!/usr/bin/env node
// Calls the advisory heptafederated preflight API. The bearer token is read only
// from the environment and is never printed or placed in the request body.
import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';

const endpointPath = '/api/v1/governance/heptafederated/preflight';
const token = process.env.GENESIS_ADMIN_API_TOKEN;
if (!token) {
  process.stderr.write('GENESIS_ADMIN_API_TOKEN is required.\n');
  process.exit(2);
}

const inputPath = process.argv[2] ?? '-';
let rawInput;
if (inputPath === '-') {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  rawInput = Buffer.concat(chunks).toString('utf8');
} else {
  rawInput = readFileSync(inputPath, 'utf8');
}

let payload;
try {
  payload = JSON.parse(rawInput);
} catch {
  process.stderr.write('Input must be a JSON request document.\n');
  process.exit(2);
}

const baseUrl = process.env.ISABELLA_API_BASE_URL ?? 'http://127.0.0.1:3000';
let target;
try {
  target = new URL(endpointPath, baseUrl);
} catch {
  process.stderr.write('ISABELLA_API_BASE_URL must be a valid HTTP(S) URL.\n');
  process.exit(2);
}

const localHost =
  target.hostname === 'localhost' ||
  target.hostname === '[::1]' ||
  (isIP(target.hostname) === 4 && target.hostname.startsWith('127.'));
if (
  (target.protocol !== 'https:' && !(target.protocol === 'http:' && localHost)) ||
  target.username ||
  target.password
) {
  process.stderr.write('Use HTTPS, or HTTP on loopback for local development.\n');
  process.exit(2);
}

try {
  const response = await fetch(target, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15_000),
  });
  const responseText = await response.text();
  let responseBody;
  try {
    responseBody = JSON.parse(responseText);
  } catch {
    responseBody = { error: 'NON_JSON_RESPONSE', status: response.status };
  }
  process.stdout.write(`${JSON.stringify(responseBody, null, 2)}\n`);
  if (!response.ok) process.exitCode = 1;
} catch (error) {
  const message = error instanceof Error ? error.message : 'Request failed';
  process.stderr.write(`Preflight request failed: ${message}\n`);
  process.exitCode = 1;
}
