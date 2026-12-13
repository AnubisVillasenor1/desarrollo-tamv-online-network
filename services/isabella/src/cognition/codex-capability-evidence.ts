/**
 * Reads the build-time source fingerprint manifest for the Codex crosswalk.
 * This proves only which source snapshot the build examined; it is not runtime health.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { listCodexCapabilities } from './codex-capability-catalog';

export interface CodexSourcePathEvidence {
  readonly path: string;
  readonly kind: 'file' | 'directory';
  readonly fileCount: number;
  readonly sha256: string;
}

export interface CodexApiSourceEvidence {
  readonly path: string;
  readonly sha256: string;
}

interface CodexCapabilityManifestEntry {
  readonly id: string;
  readonly sourcePaths: readonly CodexSourcePathEvidence[];
  readonly apiSurfaces: readonly {
    readonly route: string;
    readonly sourceFiles: readonly CodexApiSourceEvidence[];
  }[];
}

interface CodexCapabilityManifest {
  readonly schemaVersion: 1;
  readonly generatedAt: string;
  readonly sourceRevision: {
    readonly commit: string | null;
    readonly dirty: boolean | null;
  };
  readonly catalogSha256: string;
  readonly capabilities: readonly CodexCapabilityManifestEntry[];
}

export type CodexCapabilityBuildEvidence =
  | {
      readonly state: 'source-snapshot';
      readonly generatedAt: string;
      readonly sourceRevision: CodexCapabilityManifest['sourceRevision'];
      readonly catalogSha256: string;
      readonly sourcePaths: readonly CodexSourcePathEvidence[];
      readonly apiSurfaces: CodexCapabilityManifestEntry['apiSurfaces'];
    }
  | {
      readonly state: 'stale-catalog' | 'capability-missing' | 'unavailable';
      readonly reason: string;
    };

let cachedManifest: CodexCapabilityManifest | null | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isPathEvidence(value: unknown): value is CodexSourcePathEvidence {
  return (
    isRecord(value) &&
    isString(value.path) &&
    (value.kind === 'file' || value.kind === 'directory') &&
    Number.isInteger(value.fileCount) &&
    typeof value.sha256 === 'string'
  );
}

function isApiSourceEvidence(value: unknown): value is CodexApiSourceEvidence {
  return isRecord(value) && isString(value.path) && isString(value.sha256);
}

function isManifestEntry(value: unknown): value is CodexCapabilityManifestEntry {
  return (
    isRecord(value) &&
    isString(value.id) &&
    Array.isArray(value.sourcePaths) &&
    value.sourcePaths.every(isPathEvidence) &&
    Array.isArray(value.apiSurfaces) &&
    value.apiSurfaces.every(
      (surface) =>
        isRecord(surface) &&
        isString(surface.route) &&
        Array.isArray(surface.sourceFiles) &&
        surface.sourceFiles.every(isApiSourceEvidence)
    )
  );
}

function isManifest(value: unknown): value is CodexCapabilityManifest {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isString(value.generatedAt)) return false;
  if (!isRecord(value.sourceRevision)) return false;
  const { commit, dirty } = value.sourceRevision;
  if (commit !== null && !isString(commit)) return false;
  if (dirty !== null && typeof dirty !== 'boolean') return false;
  return (
    isString(value.catalogSha256) &&
    Array.isArray(value.capabilities) &&
    value.capabilities.every(isManifestEntry)
  );
}

function catalogFingerprint(): string {
  return createHash('sha256').update(JSON.stringify(listCodexCapabilities()), 'utf8').digest('hex');
}

function loadManifest(): CodexCapabilityManifest | null {
  if (cachedManifest !== undefined) return cachedManifest;
  const configuredPath = process.env.CODEX_CAPABILITY_EVIDENCE_PATH;
  const candidates = configuredPath
    ? [resolve(configuredPath)]
    : [
        resolve(process.cwd(), 'dist', 'codex-capability-evidence.json'),
        resolve(process.cwd(), 'services/isabella/dist/codex-capability-evidence.json'),
      ];
  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(readFileSync(candidate, 'utf8'));
      if (isManifest(parsed)) {
        cachedManifest = parsed;
        return cachedManifest;
      }
    } catch {
      // Continue to the fallback package-root path or report unavailable.
    }
  }
  cachedManifest = null;
  return cachedManifest;
}

export function codexCapabilityBuildEvidence(id: string): CodexCapabilityBuildEvidence {
  const manifest = loadManifest();
  if (!manifest) {
    return { state: 'unavailable', reason: 'BUILD_EVIDENCE_MANIFEST_UNAVAILABLE' };
  }
  if (manifest.catalogSha256 !== catalogFingerprint()) {
    return { state: 'stale-catalog', reason: 'BUILD_MANIFEST_DOES_NOT_MATCH_RUNTIME_CATALOG' };
  }
  const capability = manifest.capabilities.find((entry) => entry.id === id);
  if (!capability) {
    return { state: 'capability-missing', reason: 'CAPABILITY_NOT_IN_BUILD_MANIFEST' };
  }
  return {
    state: 'source-snapshot',
    generatedAt: manifest.generatedAt,
    sourceRevision: manifest.sourceRevision,
    catalogSha256: manifest.catalogSha256,
    sourcePaths: capability.sourcePaths,
    apiSurfaces: capability.apiSurfaces,
  };
}
