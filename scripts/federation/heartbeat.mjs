import { mkdir, readFile, appendFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createHash, randomUUID } from "node:crypto";

const PROTOCOL = "tamv-federation-v1";
const DEFAULT_MANIFEST_PATH = "data/federation/node.manifest.json";
const DEFAULT_STATE_DIR = process.env.TAMV_STATE_DIR || ".tamv/state";

function stableHash(value) {
  return createHash("sha256").update(JSON.stringify(sortKeys(value))).digest("hex");
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (!value || typeof value !== "object") return value;
  return Object.keys(value).sort().reduce((acc, key) => {
    acc[key] = sortKeys(value[key]);
    return acc;
  }, {});
}

export function validateManifest(manifest) {
  for (const key of ["protocol", "nodeId", "repository", "role", "capabilities", "channels"]) {
    if (manifest?.[key] === undefined) throw new Error(`Missing TAMV manifest field: ${key}`);
  }
  if (manifest.protocol !== PROTOCOL) throw new Error(`Unsupported protocol: ${manifest.protocol}`);
  if (!Array.isArray(manifest.capabilities)) throw new Error("capabilities must be an array");
  if (!manifest.channels || !Array.isArray(manifest.channels.publishes) || !Array.isArray(manifest.channels.subscribes)) {
    throw new Error("channels.publishes/subscribes must be arrays");
  }
  return manifest;
}

export async function buildHeartbeatEvent(manifestPath = DEFAULT_MANIFEST_PATH) {
  const manifest = validateManifest(JSON.parse(await readFile(manifestPath, "utf8")));
  const event = {
    id: randomUUID(),
    protocol: PROTOCOL,
    type: "NODE_HEARTBEAT",
    source: manifest.nodeId,
    repository: manifest.repository,
    createdAt: new Date().toISOString(),
    payload: {
      health: "ready",
      role: manifest.role,
      capabilities: manifest.capabilities,
      publishes: manifest.channels.publishes,
      subscribes: manifest.channels.subscribes,
      manifestHash: stableHash(manifest),
    },
  };
  event.integrity = stableHash(event);
  return { manifest, event };
}

export async function appendEvent(event, stateDir = DEFAULT_STATE_DIR) {
  const path = resolve(stateDir, "events.jsonl");
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, `${JSON.stringify(event)}\n`, "utf8");
  return path;
}

async function main() {
  const manifestPath = process.argv[2] || DEFAULT_MANIFEST_PATH;
  const { event } = await buildHeartbeatEvent(manifestPath);
  const eventPath = await appendEvent(event);
  console.log(JSON.stringify({ status: "ok", eventPath, event }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}` || process.argv[1]?.endsWith("heartbeat.mjs")) {
  main().catch((error) => {
    console.error(JSON.stringify({ status: "error", error: error instanceof Error ? error.message : String(error) }));
    process.exitCode = 1;
  });
}
