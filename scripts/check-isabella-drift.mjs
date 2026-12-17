#!/usr/bin/env node
/**
 * Isabella drift gate.
 *
 * `services/isabella` is a vendored copy of
 * AnubisVillasenor1/ISABELLA-VERSION-TERMINUS-V6. A vendored copy silently
 * diverges: the canonical repo and this one can both move, and nobody notices
 * until a security file differs. This gate makes every change to the copy an
 * explicit decision.
 *
 * It hashes the committed tree (git objects, not the working directory) so that
 * uncommitted local experiments never produce false positives:
 *
 *   treeHash = sha256( join(sorted(path + "\0" + blobSha1 + "\n")) )
 *
 * Usage:
 *   node scripts/check-isabella-drift.mjs                 # verify (CI)
 *   node scripts/check-isabella-drift.mjs --print         # print current hash
 *   node scripts/check-isabella-drift.mjs --update        # rewrite manifest
 *   node scripts/check-isabella-drift.mjs --update --upstream-commit <sha>
 *
 * Exit codes: 0 ok, 1 drift or invalid manifest, 2 usage/environment error.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const EXCLUDES = [
  'node_modules',
  '.git',
  'dist',
  '.next',
  'coverage',
  '__pycache__',
  '.turbo',
];

function parseArgs(argv) {
  const args = {
    repo: ROOT,
    path: 'services/isabella',
    manifest: null,
    update: false,
    print: false,
    upstreamCommit: null,
    quiet: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--update') args.update = true;
    else if (arg === '--print') args.print = true;
    else if (arg === '--quiet') args.quiet = true;
    else if (arg === '--repo') args.repo = resolve(argv[++i] ?? '');
    else if (arg === '--path') args.path = argv[++i] ?? '';
    else if (arg === '--manifest') args.manifest = resolve(argv[++i] ?? '');
    else if (arg === '--upstream-commit') args.upstreamCommit = argv[++i] ?? null;
    else {
      console.error(`Argumento no reconocido: ${arg}`);
      process.exit(2);
    }
  }
  // The manifest must live outside the hashed path: a file inside
  // services/isabella would become part of the tree it describes and the hash
  // could never converge.
  if (!args.manifest) args.manifest = resolve(args.repo, '.isabella-drift.json');
  if (!args.path) {
    console.error('Falta --path.');
    process.exit(2);
  }
  return args;
}

function git(repo, args) {
  try {
    return execFileSync('git', ['-C', repo, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    console.error(`git ${args.join(' ')} falló: ${error instanceof Error ? error.message : error}`);
    process.exit(2);
  }
}

function isExcluded(path) {
  const segments = path.split('/');
  return segments.some((segment) => EXCLUDES.includes(segment));
}

/** Returns [{ path, blob }] taken from the committed tree. */
export function readCommittedTree({ repo, path }) {
  const output = git(repo, ['ls-tree', '-r', '--full-tree', 'HEAD', '--', path]);
  const prefix = path.endsWith('/') ? path : `${path}/`;
  const entries = [];
  for (const line of output.split('\n')) {
    if (!line.trim()) continue;
    const match = /^\d+\s+(\w+)\s+([0-9a-f]{40})\t(.+)$/.exec(line);
    if (!match) continue;
    const [, type, blob, fullPath] = match;
    if (type !== 'blob') continue;
    const relativePath = fullPath.startsWith(prefix) ? fullPath.slice(prefix.length) : fullPath;
    if (isExcluded(relativePath)) continue;
    entries.push({ path: relativePath, blob });
  }
  entries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return entries;
}

export function computeTreeHash(entries) {
  const digest = createHash('sha256');
  for (const entry of entries) digest.update(`${entry.path}\u0000${entry.blob}\n`, 'utf8');
  return `sha256:${digest.digest('hex')}`;
}

export function buildManifest({ entries, treeHash, previous, upstreamCommit, now }) {
  return {
    schema: 'tamv.isabella-drift.v1',
    purpose:
      'Manifest de integridad de la copia vendorizada. Cualquier cambio debe actualizar este archivo en el mismo commit.',
    upstream: previous?.upstream ?? 'AnubisVillasenor1/ISABELLA-VERSION-TERMINUS-V6',
    vendoredPath: previous?.vendoredPath ?? 'services/isabella',
    upstreamCommit: upstreamCommit ?? previous?.upstreamCommit ?? 'unknown',
    fileCount: entries.length,
    treeHash,
    excludes: EXCLUDES,
    generatedAt: now,
    generatedBy: 'scripts/check-isabella-drift.mjs --update',
  };
}

function loadManifest(file) {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    console.error(`Manifest inválido (${file}): ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const entries = readCommittedTree(args);
  const treeHash = computeTreeHash(entries);
  const previous = loadManifest(args.manifest);

  if (args.update) {
    const manifest = buildManifest({
      entries,
      treeHash,
      previous,
      upstreamCommit: args.upstreamCommit,
      now: new Date().toISOString(),
    });
    writeFileSync(args.manifest, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    console.log(
      `Manifest actualizado: ${relative(ROOT, args.manifest)} · ${entries.length} archivos · ${treeHash}`,
    );
    return 0;
  }

  if (args.print) {
    console.log(JSON.stringify({ fileCount: entries.length, treeHash }, null, 2));
    return 0;
  }

  if (!previous) {
    console.error(
      `No existe el manifest ${relative(ROOT, args.manifest)}. Ejecuta: node scripts/check-isabella-drift.mjs --update`,
    );
    return 1;
  }

  const issues = [];
  if (previous.schema !== 'tamv.isabella-drift.v1') {
    issues.push(`schema inesperado: ${previous.schema}`);
  }
  if (previous.treeHash !== treeHash) {
    issues.push(`treeHash ${treeHash} != manifest ${previous.treeHash}`);
  }
  if (Number(previous.fileCount) !== entries.length) {
    issues.push(`fileCount ${entries.length} != manifest ${previous.fileCount}`);
  }

  if (issues.length > 0) {
    console.error('Deriva detectada en la copia vendorizada de Isabella.');
    for (const issue of issues) console.error(`  - ${issue}`);
    console.error('');
    console.error('Si el cambio es intencional, registra la sincronización en el mismo commit:');
    console.error('  node scripts/check-isabella-drift.mjs --update --upstream-commit <sha>');
    return 1;
  }

  if (!args.quiet) {
    console.log(
      `Sin deriva: ${entries.length} archivos coinciden con ${relative(ROOT, args.manifest)} (${treeHash}).`,
    );
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
