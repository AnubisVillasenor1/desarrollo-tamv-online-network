#!/usr/bin/env node
// Checks that the machine-readable Codex crosswalk still points to source
// paths present in this checkout. Presence is not a claim of runtime wiring.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listCodexCapabilities } from '../src/cognition/codex-capability-catalog.ts';
import { MASTER_FEDERATIONS } from '../src/cognition/heptafederated-meta-orchestrator.ts';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = resolve(packageRoot, 'src');
const manifestPath = resolve(packageRoot, 'dist', 'codex-capability-evidence.json');
const allowedStatuses = new Set([
  'code-present',
  'partial',
  'provider-dependent',
  'design-only',
]);
const capabilities = listCodexCapabilities();
const sourceRoutes = new Map();
const ids = new Set();
const errors = [];

for (const relativePath of readdirSync(sourceRoot, { recursive: true, encoding: 'utf8' })) {
  if (!relativePath.endsWith('.ts')) continue;
  const source = readFileSync(resolve(sourceRoot, relativePath), 'utf8');
  const routePattern = /\b(?:deps\.)?app\.(get|post|put|patch|delete)\(\s*(["'])([^"']+)\2/gi;
  for (const match of source.matchAll(routePattern)) {
    const route = `${match[1].toUpperCase()} ${match[3]}`;
    if (!sourceRoutes.has(route)) sourceRoutes.set(route, new Set());
    sourceRoutes.get(route).add(relativePath.replace(/\\/g, '/'));
  }
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function filesUnder(absolutePath) {
  const stat = statSync(absolutePath);
  if (stat.isFile()) return [absolutePath];
  if (!stat.isDirectory()) return [];
  const files = [];
  for (const item of readdirSync(absolutePath, { withFileTypes: true })) {
    const child = resolve(absolutePath, item.name);
    if (item.isFile()) files.push(child);
    else if (item.isDirectory()) files.push(...filesUnder(child));
  }
  return files;
}

function sourceEvidence(sourcePath) {
  const absolutePath = resolve(packageRoot, sourcePath);
  const isDirectory = statSync(absolutePath).isDirectory();
  const files = filesUnder(absolutePath)
    .map((file) => ({
      path: resolve(packageRoot, file).slice(packageRoot.length + 1).replace(/\\/g, '/'),
      sha256: sha256(readFileSync(file)),
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
  return {
    path: sourcePath,
    kind: isDirectory ? 'directory' : 'file',
    fileCount: files.length,
    sha256: sha256(JSON.stringify(files)),
  };
}

function repositoryRevision() {
  try {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: packageRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain'], {
      cwd: packageRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim().length > 0;
    return { commit, dirty };
  } catch {
    return { commit: null, dirty: null };
  }
}

if (capabilities.length !== 20) {
  errors.push(`Expected 20 catalog families; found ${capabilities.length}`);
}

for (const capability of capabilities) {
  if (ids.has(capability.id)) errors.push(`Duplicate capability id: ${capability.id}`);
  ids.add(capability.id);
  if (!allowedStatuses.has(capability.status)) {
    errors.push(`${capability.id}: unknown evidence status ${capability.status}`);
  }
  if (!MASTER_FEDERATIONS.includes(capability.masterFederation)) {
    errors.push(`${capability.id}: unknown master federation ${capability.masterFederation}`);
  }
  if (!capability.sourcePaths.length) errors.push(`${capability.id}: no source paths declared`);
  if (!Array.isArray(capability.apiSurfaces)) {
    errors.push(`${capability.id}: apiSurfaces must be an array`);
  } else {
    for (const apiSurface of capability.apiSurfaces) {
      if (!sourceRoutes.has(apiSurface)) {
        errors.push(`${capability.id}: API surface not found in source: ${apiSurface}`);
      }
    }
  }
  for (const sourcePath of capability.sourcePaths) {
    const absolutePath = resolve(packageRoot, sourcePath);
    if (!absolutePath.startsWith(`${packageRoot}${process.platform === 'win32' ? '\\' : '/'}`)) {
      errors.push(`${capability.id}: source path escapes package root: ${sourcePath}`);
    } else if (!existsSync(absolutePath)) {
      errors.push(`${capability.id}: source path not found: ${sourcePath}`);
    }
  }
}

if (errors.length) {
  process.stderr.write(`${errors.map((error) => `- ${error}`).join('\n')}\n`);
  process.exit(1);
}

process.stdout.write(
  `Verified ${capabilities.length} Codex capability entries, ${ids.size} unique ids, ` +
    `${capabilities.reduce((count, item) => count + item.apiSurfaces.length, 0)} declared API surfaces. ` +
    'Source/route presence does not prove runtime health or complete feature coverage.\n'
);

if (process.argv.includes('--write-manifest')) {
  const revision = repositoryRevision();
  const manifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    sourceRevision: revision,
    catalogSha256: sha256(JSON.stringify(capabilities)),
    capabilities: capabilities.map((capability) => ({
      id: capability.id,
      sourcePaths: capability.sourcePaths.map(sourceEvidence),
      apiSurfaces: capability.apiSurfaces.map((route) => ({
        route,
        sourceFiles: [...(sourceRoutes.get(route) ?? [])]
          .sort()
          .map((file) => ({ path: file, sha256: sha256(readFileSync(resolve(sourceRoot, file))) })),
      })),
    })),
    limitation:
      'Build snapshot evidence only; hashes do not prove that provider-dependent behavior is healthy or deployed.',
  };
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  process.stdout.write(`Wrote build evidence manifest: ${manifestPath}\n`);
}
