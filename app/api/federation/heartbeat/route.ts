import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROTOCOL = "tamv-federation-v1";
const MANIFEST_PATH = join(process.cwd(), "data", "federation", "node.manifest.json");
const CONTRACTS = [
  "docs/api-contracts/isabella-ai.openapi.yaml",
  "docs/api-contracts/tamv-dm-x4.openapi.yaml",
];
const SOURCE_REGISTRY = "data/federation/external-sources.json";

function stableHash(value: unknown): string {
  if (Array.isArray(value)) return stableHash(value.map((v) => v));
  if (!value || typeof value !== "object") return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const sorted = Object.keys(value as Record<string, unknown>).sort().reduce((acc, key) => {
    acc[key] = (value as Record<string, unknown>)[key];
    return acc;
  }, {} as Record<string, unknown>);
  return createHash("sha256").update(JSON.stringify(sorted)).digest("hex");
}

function validateManifest(manifest: any) {
  const missing = ["protocol", "nodeId", "repository", "role", "capabilities", "channels"].filter((k) => manifest?.[k] === undefined);
  const errors: string[] = [];
  if (missing.length) errors.push(`missing:${missing.join(",")}`);
  if (manifest?.protocol !== PROTOCOL) errors.push("unsupported_protocol");
  if (!Array.isArray(manifest?.capabilities)) errors.push("capabilities_not_array");
  if (!Array.isArray(manifest?.channels?.publishes) || !Array.isArray(manifest?.channels?.subscribes)) errors.push("channels_invalid");
  return { ok: errors.length === 0, errors };
}

async function exists(path: string) {
  try { await readFile(path, "utf8"); return true; } catch { return false; }
}

export async function GET() {
  try {
    const raw = await readFile(MANIFEST_PATH, "utf8");
    const manifest = JSON.parse(raw);
    const validation = validateManifest(manifest);
    const contracts = await Promise.all(CONTRACTS.map(async (p) => ({ path: p, present: await exists(join(process.cwd(), p)) })));
    const sourceRegistryPresent = await exists(join(process.cwd(), SOURCE_REGISTRY));
    return Response.json({
      ok: validation.ok,
      protocol: PROTOCOL,
      checkedAt: new Date().toISOString(),
      manifest: {
        nodeId: manifest.nodeId ?? null,
        repository: manifest.repository ?? null,
        role: manifest.role ?? null,
        version: manifest.version ?? null,
        manifestHash: stableHash(manifest),
      },
      validation,
      contracts,
      sourceRegistry: { path: SOURCE_REGISTRY, present: sourceRegistryPresent },
      source: "local-federation-manifest",
      operationalVerification: "UNVERIFIED",
    }, { status: validation.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
  } catch (error) {
    return Response.json({ ok: false, error: "manifest_unreadable", operationalVerification: "UNVERIFIED" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
