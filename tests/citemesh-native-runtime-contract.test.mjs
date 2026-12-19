import test from "node:test";
import { resolveCitemeshSfuOrigins, validateCitemeshSfuEndpoint } from "../lib/citemesh/sfu-origins.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

const migration = read("migrations/0048_citemesh_native_media_mesh.sql");
const sfu = read("services/citemesh-sfu/src/server.mjs");
const security = read("services/citemesh-sfu/src/security.mjs");
const client = read("services/citemesh-sfu/src/client.mjs");
const packageJson = JSON.parse(read("services/citemesh-sfu/package.json"));
const roomApi = read("app/api/v1/citemesh/rooms/[roomId]/join-token/route.ts");
const heartbeatApi = read("app/api/v1/citemesh/internal/heartbeat/route.ts");
const telemetryApi = read("app/api/v1/citemesh/telemetry/route.ts");
const monitoringApi = read("app/api/v1/citemesh/monitoring/route.ts");
const policy = read("services/isabella/src/fabric/citemesh-media-mesh.ts");
const nextConfig = read("next.config.mjs");
const portal = read("components/citemesh/citemesh-room.tsx");
const sfuEnvExample = read("services/citemesh-sfu/.env.example");
const sfuCompose = read("docker-compose.citemesh.yml");
const architecture = read("docs/architecture/citemesh-native-media-mesh-v1.md");

test("CITEMESH origin policy rejects unsafe origins and unpaired websocket endpoints", () => {
  assert.deepEqual(resolveCitemeshSfuOrigins(undefined), { ok: false, reason: "not_configured" });
  assert.deepEqual(resolveCitemeshSfuOrigins(""), { ok: false, reason: "not_configured" });
  assert.deepEqual(resolveCitemeshSfuOrigins("http://sfu.example.test"), { ok: false, reason: "invalid" });
  assert.deepEqual(resolveCitemeshSfuOrigins("https://sfu.example.test/private"), { ok: false, reason: "invalid" });

  const policy = resolveCitemeshSfuOrigins("https://sfu.example.test, https://sfu.example.test/");
  assert.deepEqual(policy, { ok: true, origins: ["https://sfu.example.test"] });
  assert.deepEqual(
    validateCitemeshSfuEndpoint("https://sfu.example.test", "wss://sfu.example.test/ws", policy.origins),
    { ok: true, httpOrigin: "https://sfu.example.test", wsEndpoint: "wss://sfu.example.test/ws" },
  );
  assert.deepEqual(
    validateCitemeshSfuEndpoint("https://attacker.example.test", "wss://attacker.example.test/ws", policy.origins),
    { ok: false, reason: "origin_not_allowed" },
  );
  assert.deepEqual(
    validateCitemeshSfuEndpoint("https://sfu.example.test", "wss://other.example.test/ws", policy.origins),
    { ok: false, reason: "endpoint_invalid" },
  );
  assert.deepEqual(
    validateCitemeshSfuEndpoint("https://sfu.example.test", "wss://sfu.example.test/other", policy.origins),
    { ok: false, reason: "endpoint_invalid" },
  );
});

test("migration persists rooms, membership, regional SFUs, QoE samples and anti-replay nonces", () => {
  for (const name of [
    "citemesh_rooms",
    "citemesh_room_members",
    "citemesh_sfu_nodes",
    "citemesh_sfu_heartbeat_nonces",
    "citemesh_media_quality_samples",
  ]) {
    assert.match(migration, new RegExp("CREATE TABLE IF NOT EXISTS public\\." + name));
  }
  assert.match(migration, /sample_idempotency_key text[^,]*UNIQUE/);
  assert.match(migration, /last_seen_at timestamptz NOT NULL/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.citemesh_sfu_heartbeat_nonces \([\s\S]*?nonce text NOT NULL[\s\S]*?expires_at timestamptz NOT NULL[\s\S]*?PRIMARY KEY \(node_id, nonce\)/);
  assert.match(migration, /REVOKE ALL ON TABLE[\s\S]*?FROM PUBLIC/);
  assert.match(migration, /IF EXISTS \(SELECT 1 FROM pg_roles WHERE rolname = role_name\)/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.%I FROM %I/);
  assert.equal((migration.match(/\bBEGIN;/g) ?? []).length, 0);
  assert.equal((migration.match(/\bCOMMIT;/g) ?? []).length, 0);
});

test("regional runtime uses native mediasoup and configured pipe relays", () => {
  assert.match(packageJson.dependencies.mediasoup, /^3\./);
  assert.match(packageJson.dependencies["mediasoup-client"], /^3\./);
  assert.match(sfu, /from "mediasoup"/);
  assert.match(sfu, /createPipeTransport/);
  assert.match(sfu, /enableSrtp: true/);
  assert.match(sfu, /\/producers\/mirror/);
  assert.match(sfu, /\/producers\/unmirror/);
  assert.match(sfu, /createPipeTransport/);
  assert.match(sfu, /CitemeshBus/);
  assert.doesNotMatch(JSON.stringify(packageJson.dependencies), /daily-js|react-native-daily-js/);
});

test("interregional requests are signed, time-bound, replay-protected and join tokens are room-scoped", () => {
  assert.match(security, /CITEMESH:INTERNAL:V1/);
  assert.match(security, /verifyCitemeshInternalSignature/);
  assert.match(security, /timingSafeEqual/);
  assert.match(security, /JOIN_TOKEN_SIGNATURE_INVALID/);
  assert.match(security, /JOIN_TOKEN_EXPIRED/);
  assert.match(sfu, /nonceCache\.has\(key\)/);
  assert.match(sfu, /peerRecord\(nodeId\)/);
  assert.match(roomApi, /CITEMESH_JOIN_TOKEN_SECRET/);
  assert.match(roomApi, /TOKEN_AUDIENCE/);
  assert.match(roomApi, /member_role/);
  assert.match(roomApi, /tokenTtlSeconds: 3600/);
});

test("the SFU client sends media through mediasoup-client and applies a measured adaptive layer", () => {
  assert.match(client, /from "mediasoup-client"/);
  assert.match(client, /getUserMedia/);
  assert.match(client, /summarizeCitemeshRtcStats/);
  assert.match(client, /updateCitemeshAdaptivePolicy/);
  assert.match(client, /setMaxSpatialLayer/);
  assert.match(policy, /SEVERE_CONGESTION_DOWNGRADE/);
  assert.match(policy, /stableUpgradeSamples >= 3/);
  assert.match(policy, /maxBitrateBps: 1_500_000/);
});

test("the join portal probes regional health and the iframe token is not encoded in the URL", () => {
  assert.match(portal, /new URL\(\"\/healthz\", node\.httpUrl\)/);
  assert.match(portal, /chooseCitemeshSfuRegion/);
  assert.match(portal, /postMessage/);
  assert.match(portal, /token: joinToken/);
  assert.doesNotMatch(portal, /src=\{[^}]*\btoken\b/i);
});

test("heartbeats and client QoE are authenticated, room-authorized and persisted", () => {
  assert.match(heartbeatApi, /CITEMESH_CONTROL_PLANE_SECRET/);
  assert.match(heartbeatApi, /CITEMESH_HEARTBEAT_REPLAYED/);
  assert.match(heartbeatApi, /CITEMESH:INTERNAL:V1/);
  assert.match(heartbeatApi, /CITEMESH_SFU_ORIGINS/);
  assert.match(heartbeatApi, /CITEMESH_SFU_ORIGIN_NOT_ALLOWED/);
  assert.match(roomApi, /public_http_url = ANY\(\$1::text\[\]\)/);
  assert.match(roomApi, /CITEMESH_SFU_ORIGINS/);
  assert.match(heartbeatApi, /last_seen_at/);
  assert.match(telemetryApi, /auth\.api\.getSession/);
  assert.match(telemetryApi, /citemesh_room_members/);
  assert.match(telemetryApi, /sample_idempotency_key/);
  assert.match(monitoringApi, /role !== \"admin\"/);
  assert.match(monitoringApi, /percentile_cont\(0\.95\)/);
});

test("the Next security policy grants camera/microphone and iframe sources only to configured SFU origins", () => {
  assert.match(nextConfig, /CITEMESH_SFU_ORIGINS/);
  assert.match(nextConfig, /citemeshPermissionsPolicy/);
  assert.match(nextConfig, /citemeshFrameSources/);
  assert.match(nextConfig, /camera=\(/);
  assert.match(nextConfig, /microphone=\(/);
});

test("multi-region mesh configuration documents and forwards the shared secret and the architecture reference exists", () => {
  assert.match(sfu, /CITEMESH_MESH_SHARED_SECRET/);
  assert.match(sfuEnvExample, /CITEMESH_MESH_SHARED_SECRET=/);
  assert.match(sfuCompose, /CITEMESH_MESH_SHARED_SECRET:/);
  assert.match(architecture, /CITEMESH_MESH_SHARED_SECRET/);
  assert.match(architecture, /CITEMESH:INTERNAL:V1/);
  assert.match(architecture, /CITEMESH_SFU_ORIGINS/);
  assert.match(architecture, /0048_citemesh_native_media_mesh\.sql/);
  assert.match(architecture, /NOT VERIFIED/);
});
