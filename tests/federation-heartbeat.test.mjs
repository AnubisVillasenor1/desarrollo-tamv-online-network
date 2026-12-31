import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { buildHeartbeatEvent, validateManifest } from "../scripts/federation/heartbeat.mjs";

const manifest = {
  protocol: "tamv-federation-v1",
  nodeId: "tamv.data",
  repository: "OsoPanda1/datostamv",
  role: "data",
  version: "0.1.0",
  capabilities: ["data-store"],
  channels: { publishes: ["NODE_HEARTBEAT"], subscribes: ["ASSET_READY"] },
};

test("validateManifest accepts valid manifest", () => {
  assert.equal(validateManifest(structuredClone(manifest)).nodeId, "tamv.data");
});

test("validateManifest rejects missing fields", () => {
  assert.throws(() => validateManifest({ protocol: "tamv-federation-v1" }), /Missing TAMV manifest field/);
});

test("buildHeartbeatEvent returns deterministic-shape event with integrity hash", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tamv-federation-"));
  const p = join(dir, "manifest.json");
  await writeFile(p, JSON.stringify(manifest), "utf8");
  const { event } = await buildHeartbeatEvent(p);
  assert.equal(event.type, "NODE_HEARTBEAT");
  assert.equal(event.source, "tamv.data");
  assert.match(event.integrity, /^[a-f0-9]{64}$/);
  assert.match(event.payload.manifestHash, /^[a-f0-9]{64}$/);
});
