import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import {
  createCitemeshInternalSignature,
  safeCompare,
  verifyCitemeshInternalSignature,
  verifyCitemeshJoinToken,
} from "./security.mjs";
import { readFile } from "node:fs/promises";
import { cpus, loadavg, totalmem } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mediasoup from "mediasoup";
import { WebSocket, WebSocketServer } from "ws";
import { CitemeshBus } from "../../isabella/src/fabric/citemesh.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VERSION = "1.0.0";
const TOKEN_ISSUER = "tamv-citemesh";
const TOKEN_AUDIENCE = "citemesh-sfu";
const ROOM_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const NODE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u;
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/u;
const CODE_RE = /^[A-Z0-9._:-]{1,96}$/u;
const MAX_SIGNAL_MESSAGE_BYTES = 128 * 1024;
const MAX_INTERNAL_BODY_BYTES = 256 * 1024;
const MAX_PEERS_PER_ROOM = Math.max(2, Math.min(250, Number(process.env.CITEMESH_MAX_PARTICIPANTS_PER_ROOM || 40)));
const MAX_ROOMS = Math.max(1, Math.min(10000, Number(process.env.CITEMESH_MAX_ROOMS || 1000)));
const MAX_TRANSPORTS_PER_PEER = 4;
const MAX_PRODUCERS_PER_PEER = 4;
const MAX_CONSUMERS_PER_PEER = 96;
const TOKEN_CLOCK_SKEW_SECONDS = 30;
const INTERNAL_CLOCK_SKEW_MS = 60_000;
const NONCE_RETENTION_MS = 120_000;
const ROOM_IDLE_RETENTION_MS = 120_000;
const MAX_SAMPLE_HISTORY = 300;
const HTTP_RATE_WINDOW_MS = 60_000;
const HTTP_RATE_LIMIT = 120;
const SIGNAL_RATE_LIMIT = 180;

function requiredEnv(name, minLength = 1) {
  const value = process.env[name]?.trim() ?? "";
  if (value.length < minLength) throw new Error("CONFIG_REQUIRED_" + name);
  return value;
}

function optionalEnv(name, fallback = "") {
  return (process.env[name] ?? fallback).trim();
}

function parsePositiveInt(name, fallback, minimum, maximum) {
  const raw = optionalEnv(name, String(fallback));
  const value = Number(raw);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error("CONFIG_INVALID_" + name);
  }
  return value;
}

function parseAllowedOrigins() {
  const fallback = process.env.NODE_ENV === "production" ? "" : "http://localhost:3000,http://127.0.0.1:3000";
  const origins = optionalEnv("CITEMESH_ALLOWED_ORIGINS", fallback)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const unique = [...new Set(origins)];
  for (const origin of unique) {
    let parsed;
    try { parsed = new URL(origin); } catch { throw new Error("CONFIG_INVALID_CITEMESH_ALLOWED_ORIGINS"); }
    if (!["https:", "http:"].includes(parsed.protocol) || parsed.origin !== origin) {
      throw new Error("CONFIG_INVALID_CITEMESH_ALLOWED_ORIGINS");
    }
  }
  if (process.env.NODE_ENV === "production" && unique.length === 0) {
    throw new Error("CONFIG_REQUIRED_CITEMESH_ALLOWED_ORIGINS");
  }
  return unique;
}

function parsePeerRegistry(raw, ownNodeId) {
  if (!raw) return [];
  let list;
  try { list = JSON.parse(raw); } catch { throw new Error("CONFIG_INVALID_CITEMESH_MESH_PEERS_JSON"); }
  if (!Array.isArray(list) || list.length > 32) throw new Error("CONFIG_INVALID_CITEMESH_MESH_PEERS_JSON");
  const seen = new Set();
  return list.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("CONFIG_INVALID_CITEMESH_MESH_PEERS_JSON");
    }
    const nodeId = String(item.nodeId ?? "");
    const region = String(item.region ?? "");
    const baseUrl = String(item.baseUrl ?? "");
    const meshAddress = String(item.meshAddress ?? "");
    if (!NODE_ID_RE.test(nodeId) || nodeId === ownNodeId || !/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/u.test(region)) {
      throw new Error("CONFIG_INVALID_CITEMESH_MESH_PEERS_JSON");
    }
    if (seen.has(nodeId)) throw new Error("CONFIG_DUPLICATE_CITEMESH_MESH_PEER");
    seen.add(nodeId);
    const url = new URL(baseUrl);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
      throw new Error("CONFIG_PEER_URL_MUST_BE_HTTPS");
    }
    if (!meshAddress || /[\/@\s]/u.test(meshAddress) || meshAddress.length > 253) {
      throw new Error("CONFIG_INVALID_CITEMESH_MESH_ADDRESS");
    }
    return Object.freeze({ nodeId, region, baseUrl: url.origin, meshAddress });
  });
}

function loadConfig() {
  const nodeId = requiredEnv("CITEMESH_NODE_ID");
  const region = requiredEnv("CITEMESH_REGION");
  if (!NODE_ID_RE.test(nodeId)) throw new Error("CONFIG_INVALID_CITEMESH_NODE_ID");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/u.test(region)) throw new Error("CONFIG_INVALID_CITEMESH_REGION");

  const publicHttpUrl = requiredEnv("CITEMESH_PUBLIC_HTTP_URL");
  const publicWsUrl = requiredEnv("CITEMESH_PUBLIC_WS_URL");
  const httpUrl = new URL(publicHttpUrl);
  const wsUrl = new URL(publicWsUrl);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(httpUrl.hostname);
  if (httpUrl.protocol !== "https:" && !(isLocal && httpUrl.protocol === "http:")) {
    throw new Error("CONFIG_PUBLIC_HTTP_URL_MUST_BE_HTTPS");
  }
  if (wsUrl.protocol !== "wss:" && !(isLocal && wsUrl.protocol === "ws:")) {
    throw new Error("CONFIG_PUBLIC_WS_URL_MUST_BE_WSS");
  }
  if (wsUrl.host !== httpUrl.host || wsUrl.pathname !== "/ws" || wsUrl.search || wsUrl.hash) {
    throw new Error("CONFIG_PUBLIC_WS_URL_MUST_MATCH_HTTP_ORIGIN_AND_END_IN_WS");
  }

  const joinTokenSecret = requiredEnv("CITEMESH_JOIN_TOKEN_SECRET", 32);
  const controlPlaneUrl = optionalEnv("CITEMESH_CONTROL_PLANE_URL");
  if (process.env.NODE_ENV === "production" && !controlPlaneUrl) {
    throw new Error("CONFIG_REQUIRED_CITEMESH_CONTROL_PLANE_URL");
  }
  if (controlPlaneUrl) {
    const controlUrl = new URL(controlPlaneUrl);
    if (controlUrl.protocol !== "https:" || controlUrl.search || controlUrl.hash) {
      throw new Error("CONFIG_CONTROL_PLANE_URL_MUST_BE_HTTPS");
    }
  }
  const controlPlaneSecret = controlPlaneUrl ? requiredEnv("CITEMESH_CONTROL_PLANE_SECRET", 32) : "";
  const peers = parsePeerRegistry(optionalEnv("CITEMESH_MESH_PEERS_JSON"), nodeId);
  const meshSharedSecret = peers.length ? requiredEnv("CITEMESH_MESH_SHARED_SECRET", 32) : "";
  const announcedAddress = requiredEnv("CITEMESH_ANNOUNCED_ADDRESS");
  if (/[\\/@\\s]/u.test(announcedAddress) || announcedAddress.length > 253) {
    throw new Error("CONFIG_INVALID_CITEMESH_ANNOUNCED_ADDRESS");
  }
  const allowedOrigins = parseAllowedOrigins();
  const metricsToken = optionalEnv("CITEMESH_METRICS_TOKEN");
  if (process.env.NODE_ENV === "production" && metricsToken.length < 32) {
    throw new Error("CONFIG_REQUIRED_CITEMESH_METRICS_TOKEN");
  }
  return Object.freeze({
    nodeId,
    region,
    publicHttpUrl: httpUrl.origin,
    publicWsUrl: wsUrl.origin + "/ws",
    bindHost: optionalEnv("CITEMESH_BIND_HOST", "0.0.0.0"),
    bindIp: optionalEnv("CITEMESH_RTC_BIND_IP", "0.0.0.0"),
    announcedAddress,
    meshBindIp: optionalEnv("CITEMESH_MESH_BIND_IP", "0.0.0.0"),
    httpPort: parsePositiveInt("CITEMESH_HTTP_PORT", 8080, 1, 65535),
    rtcMinPort: parsePositiveInt("CITEMESH_RTC_MIN_PORT", 40000, 1024, 65534),
    rtcMaxPort: parsePositiveInt("CITEMESH_RTC_MAX_PORT", 49999, 1025, 65535),
    workerCount: parsePositiveInt("CITEMESH_WORKERS", Math.max(1, Math.min(cpus().length, 4)), 1, 32),
    capacity: parsePositiveInt("CITEMESH_NODE_CAPACITY", 100, 1, 100000),
    maxRooms: MAX_ROOMS,
    maxParticipantsPerRoom: MAX_PEERS_PER_ROOM,
    joinTokenSecret,
    controlPlaneUrl,
    controlPlaneSecret,
    meshSharedSecret,
    peers,
    allowedOrigins,
    metricsToken,
    parentOrigins: allowedOrigins,
    heartbeatIntervalMs: parsePositiveInt("CITEMESH_HEARTBEAT_INTERVAL_MS", 15000, 5000, 60000),
    logLevel: optionalEnv("CITEMESH_LOG_LEVEL", "info"),
  });
}

const config = loadConfig();
if (config.rtcMaxPort <= config.rtcMinPort) throw new Error("CONFIG_INVALID_RTC_PORT_RANGE");

const bus = new CitemeshBus(3000, 200);
const nonceCache = new Map();
const httpRate = new Map();
const signalRate = new Map();
const rooms = new Map();
const workers = [];
const peerById = new Map();
const requestLatencySamples = [];
const clientQualitySamples = [];
const counters = {
  wsConnections: 0,
  wsRejected: 0,
  wsRequests: 0,
  wsRequestErrors: 0,
  producersCreated: 0,
  producersClosed: 0,
  consumersCreated: 0,
  relayMirrorsCreated: 0,
  relayMirrorsClosed: 0,
  internalRequests: 0,
  internalFailures: 0,
  telemetrySamples: 0,
};
let nextWorkerIndex = 0;
let heartbeatTimer;
let sweepTimer;
let meshHealthTimer;

bus.subscribe("*", (event) => {
  process.stdout.write(JSON.stringify({
    at: event.timestamp,
    level: "info",
    component: "citemesh",
    nodeId: config.nodeId,
    eventId: event.id,
    eventType: event.type,
    source: event.source,
    correlationId: event.correlationId ?? null,
  }) + "\n");
});

function emit(type, payload = {}, correlationId) {
  void bus.publish({
    type,
    source: config.nodeId,
    payload,
    correlationId,
  }).catch(() => {});
}

function log(level, code, fields = {}) {
  const value = { at: new Date().toISOString(), level, component: "citemesh-sfu", nodeId: config.nodeId, code, ...fields };
  process.stdout.write(JSON.stringify(value) + "\n");
}

function pruneNonceCache(now = Date.now()) {
  for (const [key, expiresAt] of nonceCache) {
    if (expiresAt <= now) nonceCache.delete(key);
  }
}

function parseJsonObject(raw, errorCode = "INVALID_JSON") {
  let value;
  try { value = JSON.parse(raw); } catch { throw new Error(errorCode); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(errorCode);
  return value;
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function allowOrigin(origin) {
  return typeof origin === "string" && config.allowedOrigins.includes(origin);
}

function corsHeaders(origin) {
  if (!allowOrigin(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "content-type,authorization,x-citemesh-metrics-token",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
}

function sendJson(res, status, data, origin) {
  const headers = corsHeaders(origin);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(JSON.stringify(data));
}

function sendProblem(res, status, code, detail, origin) {
  sendJson(res, status, { type: "about:blank", title: code, status, code, detail }, origin);
}

function requestIp(req) {
  return typeof req.socket?.remoteAddress === "string" ? req.socket.remoteAddress : "unknown";
}

function checkRateLimit(table, key, limit, windowMs) {
  const now = Date.now();
  let entry = table.get(key);
  if (!entry || now - entry.startedAt >= windowMs) {
    entry = { startedAt: now, count: 0 };
    table.set(key, entry);
  }
  entry.count += 1;
  if (table.size > 10000) {
    for (const [oldKey, oldEntry] of table) {
      if (now - oldEntry.startedAt >= windowMs) table.delete(oldKey);
    }
  }
  return entry.count <= limit;
}

async function readRawBody(req, maxBytes = MAX_INTERNAL_BODY_BYTES) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      const error = new Error("PAYLOAD_TOO_LARGE");
      error.status = 413;
      throw error;
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function verifyJoinToken(token) {
  return verifyCitemeshJoinToken(token, { secret: config.joinTokenSecret });
}

function peerRecord(nodeId) {
  return config.peers.find((peer) => peer.nodeId === nodeId);
}

function verifyInternalRequest(req, rawBody) {
  const nodeId = req.headers["x-citemesh-node-id"];
  const timestamp = req.headers["x-citemesh-timestamp"];
  const nonce = req.headers["x-citemesh-nonce"];
  const signature = req.headers["x-citemesh-signature"];
  if (
    typeof nodeId !== "string" || !peerRecord(nodeId) ||
    typeof timestamp !== "string" || !/^\d{13}$/u.test(timestamp) ||
    typeof nonce !== "string" || !/^[0-9a-f-]{36}$/iu.test(nonce) ||
    typeof signature !== "string" || !/^[0-9a-f]{64}$/u.test(signature)
  ) {
    throw new Error("INTERNAL_AUTH_HEADERS_INVALID");
  }
  const now = Date.now();
  if (Math.abs(now - Number(timestamp)) > INTERNAL_CLOCK_SKEW_MS) throw new Error("INTERNAL_CLOCK_SKEW");
  const key = nodeId + ":" + nonce;
  pruneNonceCache(now);
  if (nonceCache.has(key)) throw new Error("INTERNAL_REPLAY_REJECTED");
  const pathname = new URL(req.url, "http://citemesh.local").pathname;
  const expected = hmac(config.meshSharedSecret, req.method, pathname, timestamp, nonce, nodeId, rawBody);
  if (!safeCompare(expected, signature)) throw new Error("INTERNAL_SIGNATURE_INVALID");
  nonceCache.set(key, now + NONCE_RETENTION_MS);
  counters.internalRequests += 1;
  return nodeId;
}

async function callPeer(peer, pathname, payload) {
  if (!config.meshSharedSecret) throw new Error("MESH_SHARED_SECRET_NOT_CONFIGURED");
  const url = new URL(pathname, peer.baseUrl);
  if (url.origin !== peer.baseUrl || url.search || url.hash) throw new Error("MESH_PEER_URL_INVALID");
  const bodyText = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const nonce = randomUUID();
  const signature = createCitemeshInternalSignature({
    secret: config.meshSharedSecret,
    method: "POST",
    pathname: url.pathname,
    timestamp,
    nonce,
    nodeId: config.nodeId,
    rawBody: bodyText,
  });
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "x-citemesh-node-id": config.nodeId,
        "x-citemesh-timestamp": timestamp,
        "x-citemesh-nonce": nonce,
        "x-citemesh-signature": signature,
      },
      body: bodyText,
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    counters.internalFailures += 1;
    throw new Error("MESH_PEER_UNREACHABLE");
  }
  const raw = await response.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_INTERNAL_BODY_BYTES) {
    counters.internalFailures += 1;
    throw new Error("MESH_PEER_RESPONSE_TOO_LARGE");
  }
  let payloadResult;
  try { payloadResult = JSON.parse(raw); } catch {
    counters.internalFailures += 1;
    throw new Error("MESH_PEER_RESPONSE_INVALID");
  }
  if (!response.ok || payloadResult?.success !== true) {
    counters.internalFailures += 1;
    throw new Error(typeof payloadResult?.code === "string" ? payloadResult.code : "MESH_PEER_HTTP_" + response.status);
  }
  return payloadResult.data;
}

async function callControlPlane(payload) {
  if (!config.controlPlaneUrl) return;
  const url = new URL(config.controlPlaneUrl);
  const bodyText = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const nonce = randomUUID();
  const signature = createCitemeshInternalSignature({
    secret: config.controlPlaneSecret,
    method: "POST",
    pathname: url.pathname,
    timestamp,
    nonce,
    nodeId: config.nodeId,
    rawBody: bodyText,
  });
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      "x-citemesh-node-id": config.nodeId,
      "x-citemesh-timestamp": timestamp,
      "x-citemesh-nonce": nonce,
      "x-citemesh-signature": signature,
    },
    body: bodyText,
    signal: AbortSignal.timeout(5000),
  });
  const responseText = await response.text();
  if (!response.ok) throw new Error("CONTROL_PLANE_HTTP_" + response.status);
  if (Buffer.byteLength(responseText, "utf8") > 64 * 1024) throw new Error("CONTROL_PLANE_RESPONSE_TOO_LARGE");
}

function publishMetricSample(room, userId, sample) {
  const sanitized = {
    nodeId: config.nodeId,
    region: config.region,
    roomId: room.id,
    userId,
    rttMs: sample.rttMs,
    jitterMs: sample.jitterMs,
    packetLossPct: sample.packetLossPct,
    availableOutgoingBitrateBps: sample.availableOutgoingBitrateBps,
    outgoingBitrateBps: sample.outgoingBitrateBps,
    videoFps: sample.videoFps,
    sampledAtMs: sample.sampledAtMs,
  };
  clientQualitySamples.push({
    ...sanitized,
    tier: null,
  });
  if (clientQualitySamples.length > MAX_SAMPLE_HISTORY) clientQualitySamples.shift();
  counters.telemetrySamples += 1;
  emit("media.telemetry.sample", {
    roomId: room.id,
    userId,
    rttMs: sanitized.rttMs,
    jitterMs: sanitized.jitterMs,
    packetLossPct: sanitized.packetLossPct,
    availableOutgoingBitrateBps: sanitized.availableOutgoingBitrateBps,
  });
}

function safeErrorCode(error) {
  const message = error instanceof Error ? error.message : "";
  return /^[A-Z0-9._:-]{1,128}$/u.test(message) ? message : "CITEMESH_INTERNAL_ERROR";
}

function getRoomSnapshot(room) {
  let activeProducers = 0;
  let mirroredProducers = 0;
  for (const record of room.producers.values()) {
    activeProducers += 1;
    if (record.mirrored) mirroredProducers += 1;
  }
  return {
    roomId: room.id,
    participants: room.peers.size,
    producers: activeProducers,
    mirroredProducers,
    meshLinks: [...room.meshPipes.values()].filter((item) => item.connected).length,
  };
}

function getNodeSnapshot() {
  let participants = 0;
  let producers = 0;
  let meshLinks = new Set();
  for (const room of rooms.values()) {
    participants += room.peers.size;
    producers += room.producers.size;
    for (const [peerNodeId, pipe] of room.meshPipes) {
      if (pipe.connected) meshLinks.add(peerNodeId);
    }
  }
  const p95ServerLatencyMs = computePercentile(requestLatencySamples, 95);
  const sortedLoss = clientQualitySamples
    .map((sample) => sample.packetLossPct)
    .filter((value) => typeof value === "number" && Number.isFinite(value));
  const packetLossPct = sortedLoss.length ? computePercentile(sortedLoss, 50) : null;
  const health = (
    participants >= config.capacity ||
    (p95ServerLatencyMs !== null && p95ServerLatencyMs > 400) ||
    (packetLossPct !== null && packetLossPct > 8)
  ) ? "degraded" : "healthy";
  return {
    nodeId: config.nodeId,
    region: config.region,
    publicHttpUrl: config.publicHttpUrl,
    publicWsUrl: config.publicWsUrl,
    version: VERSION,
    health,
    activeRooms: rooms.size,
    participants,
    producers,
    capacity: config.capacity,
    cpuPercent: Math.min(100, Math.max(0, (loadavg()[0] / Math.max(1, cpus().length)) * 100)),
    memoryPercent: Math.min(100, Math.max(0, (process.memoryUsage().rss / totalmem()) * 100)),
    meshLinks: [...meshLinks].map((nodeId) => ({
      nodeId,
      connectedRooms: [...rooms.values()].filter((room) => room.meshPipes.get(nodeId)?.connected).length,
      latencyMs: peerLatencyMs.get(nodeId) ?? null,
    })),
    meshLatency: Object.fromEntries([...meshLinks].map((nodeId) => [nodeId, peerLatencyMs.get(nodeId) ?? null])),
    serverP95LatencyMs: p95ServerLatencyMs,
    packetLossPct,
    telemetrySamples: counters.telemetrySamples,
    startedAt: startedAt.toISOString(),
    lastErrorCode: lastHeartbeatErrorCode,
  };
}

const peerLatencyMs = new Map();
const startedAt = new Date();
let lastHeartbeatErrorCode = null;

function computePercentile(values, percentile) {
  const finite = values.filter((value) => typeof value === "number" && Number.isFinite(value)).sort((a, b) => a - b);
  if (!finite.length) return null;
  const index = Math.min(finite.length - 1, Math.max(0, Math.ceil(percentile / 100 * finite.length) - 1));
  return Math.round(finite[index] * 10) / 10;
}

function createRouterRtpCapabilities() {
  return [
    { kind: "audio", mimeType: "audio/opus", clockRate: 48000, channels: 2, parameters: { useinbandfec: 1, usedtx: 1 } },
    { kind: "video", mimeType: "video/VP8", clockRate: 90000, parameters: {} },
    { kind: "video", mimeType: "video/H264", clockRate: 90000, parameters: { "packetization-mode": 1, "profile-level-id": "42e01f", "level-asymmetry-allowed": 1 } },
  ];
}

async function chooseWorker() {
  if (workers.length === 0) throw new Error("MEDIASOUP_WORKER_UNAVAILABLE");
  const worker = workers[nextWorkerIndex % workers.length];
  nextWorkerIndex = (nextWorkerIndex + 1) % workers.length;
  return worker;
}

async function getOrCreateRoom(roomId) {
  if (!ROOM_ID_RE.test(roomId)) throw new Error("ROOM_ID_INVALID");
  let existing = rooms.get(roomId);
  if (existing) {
    existing.lastActivityAt = Date.now();
    return existing;
  }
  if (rooms.size >= config.maxRooms) throw new Error("ROOM_CAPACITY_EXCEEDED");

  const worker = await chooseWorker();
  const router = await worker.createRouter({ mediaCodecs: createRouterRtpCapabilities() });
  const room = {
    id: roomId,
    router,
    worker,
    peers: new Set(),
    producers: new Map(),
    mirroredProducerIds: new Map(),
    meshPipes: new Map(),
    meshLinkPromise: null,
    createdAt: Date.now(),
    lastActivityAt: Date.now(),
  };
  router.observer.on("close", () => rooms.delete(roomId));
  rooms.set(roomId, room);
  emit("media.room.created", { roomId, region: config.region });
  return room;
}

function getRoomOrThrow(roomId) {
  const room = rooms.get(roomId);
  if (!room) throw new Error("ROOM_NOT_FOUND");
  return room;
}

function createMeshPipe(room, peerNodeId) {
  const existing = room.meshPipes.get(peerNodeId);
  if (existing) return existing;
  const transportPromise = room.router.createPipeTransport({
    listenInfo: {
      protocol: "udp",
      ip: config.meshBindIp,
    },
    enableSrtp: true,
    enableRtx: true,
    enableSctp: false,
    appData: { citemeshPeerNodeId: peerNodeId, citemeshRegion: config.region },
  });
  const state = {
    peerNodeId,
    transport: null,
    pipeId: null,
    remotePipeId: null,
    connected: false,
    transportConnected: false,
    connecting: null,
    consumers: new Map(),
    mirrors: new Set(),
    remoteConnected: false,
  };
  state.connecting = transportPromise.then((transport) => {
    state.transport = transport;
    state.pipeId = transport.id;
    transport.observer.on("close", () => {
      state.connected = false;
      room.meshPipes.delete(peerNodeId);
      emit("media.mesh.pipe.closed", { roomId: room.id, peerNodeId });
    });
    return state;
  }).catch((error) => {
    room.meshPipes.delete(peerNodeId);
    throw error;
  });
  room.meshPipes.set(peerNodeId, state);
  return state;
}

async function ensurePipeForIncoming(room, peerNodeId) {
  const state = await createMeshPipe(room, peerNodeId).connecting;
  return {
    pipeId: state.pipeId,
    port: state.transport.tuple.localPort,
    srtpParameters: state.transport.srtpParameters,
    nodeId: config.nodeId,
    region: config.region,
  };
}

async function syncProducerToPeer(room, record, pipeState) {
  if (!pipeState.connected || !pipeState.remotePipeId || record.mirrored || record.producer.closed) return;
  if (pipeState.consumers.has(record.producer.id)) return;
  const remotePeer = peerRecord(pipeState.peerNodeId);
  if (!remotePeer) return;

  let consumer;
  try {
    consumer = await pipeState.transport.consume({
      producerId: record.producer.id,
      appData: { citemeshOriginProducerId: record.producer.id },
    });
    pipeState.consumers.set(record.producer.id, consumer);
    pipeState.mirrors.add(record.producer.id);
    consumer.on("producerclose", () => {
      pipeState.consumers.delete(record.producer.id);
      pipeState.mirrors.delete(record.producer.id);
    });
    await callPeer(remotePeer,
      "/internal/v1/rooms/" + encodeURIComponent(room.id) + "/producers/mirror",
      {
        roomId: room.id,
        pipeId: pipeState.remotePipeId,
        originProducerId: record.producer.id,
            kind: record.producer.kind,
        rtpParameters: consumer.rtpParameters,
        appData: { mediaSource: record.producer.kind },
      },
    );
  } catch (error) {
    if (consumer) {
      try { consumer.close(); } catch { /* cleanup */ }
      pipeState.consumers.delete(record.producer.id);
      pipeState.mirrors.delete(record.producer.id);
    }
    log("warn", "MESH_PRODUCER_MIRROR_FAILED", {
      roomId: room.id,
      peerNodeId: pipeState.peerNodeId,
      errorCode: safeErrorCode(error),
    });
  }
}

async function syncProducersToPeer(room, pipeState) {
  for (const record of room.producers.values()) {
    await syncProducerToPeer(room, record, pipeState);
  }
}

async function resetPeerPipe(room, peer, state) {
  const expectedRemotePipeId = state.remotePipeId;
  try {
    await callPeer(peer,
      "/internal/v1/rooms/" + encodeURIComponent(room.id) + "/pipes/reset",
      { roomId: room.id, expectedPeerPipeId: state.pipeId },
    );
  } catch {
    // The peer may be offline. The next authenticated ensure can request
    // replacement of the exact old remote pipe id.
  }
  try { state.transport?.close(); } catch { /* already closed */ }
  room.meshPipes.delete(peer.nodeId);
  emit("media.mesh.pipe.reset", {
    roomId: room.id,
    peerNodeId: peer.nodeId,
    previousRemotePipeId: expectedRemotePipeId,
  });
  return expectedRemotePipeId;
}

async function ensurePeerPipe(room, peer) {
  const started = Date.now();
  let state = await createMeshPipe(room, peer.nodeId).connecting;
  let resetRemotePipeId = null;

  if (state.connected && state.remotePipeId) {
    const lastProbeAt = state.lastProbeAt ?? 0;
    if (Date.now() - lastProbeAt < 15_000) return;
    const probeStarted = Date.now();
    try {
      const pong = await callPeer(
        peer,
        "/internal/v1/mesh/ping",
        { roomId: room.id, nodeId: config.nodeId },
      );
      if (pong?.nodeId !== peer.nodeId || pong?.region !== peer.region) {
        throw new Error("MESH_PING_PEER_IDENTITY_MISMATCH");
      }
      state.lastProbeAt = Date.now();
      state.probeFailures = 0;
      peerLatencyMs.set(peer.nodeId, Date.now() - probeStarted);
      return;
    } catch (error) {
      state.lastProbeAt = Date.now();
      state.probeFailures = (state.probeFailures ?? 0) + 1;
      log("warn", "MESH_HEALTH_PROBE_FAILED", {
        roomId: room.id,
        peerNodeId: peer.nodeId,
        failures: state.probeFailures,
        errorCode: safeErrorCode(error),
      });
      if (state.probeFailures < 3) return;
      resetRemotePipeId = await resetPeerPipe(room, peer, state);
      state = await createMeshPipe(room, peer.nodeId).connecting;
    }
  }

  let remotePipe = await callPeer(
    peer,
    "/internal/v1/rooms/" + encodeURIComponent(room.id) + "/pipes/ensure",
    {
      roomId: room.id,
      ...(resetRemotePipeId ? {
        resetExisting: true,
        expectedRemotePipeId: resetRemotePipeId,
      } : {}),
    },
  );
  if (!remotePipe || typeof remotePipe.pipeId !== "string" ||
      !Number.isInteger(remotePipe.port) || remotePipe.port < 1 || remotePipe.port > 65535 ||
      !isPlainObject(remotePipe.srtpParameters)) {
    throw new Error("MESH_REMOTE_PIPE_INVALID");
  }
  if (state.remotePipeId && state.remotePipeId !== remotePipe.pipeId) {
    const staleRemotePipeId = remotePipe.pipeId;
    try { state.transport.close(); } catch { /* stale pipe cleanup */ }
    room.meshPipes.delete(peer.nodeId);
    state = await createMeshPipe(room, peer.nodeId).connecting;
    remotePipe = await callPeer(
      peer,
      "/internal/v1/rooms/" + encodeURIComponent(room.id) + "/pipes/ensure",
      {
        roomId: room.id,
        resetExisting: true,
        expectedRemotePipeId: staleRemotePipeId,
      },
    );
    if (!remotePipe || typeof remotePipe.pipeId !== "string" ||
        !Number.isInteger(remotePipe.port) || remotePipe.port < 1 || remotePipe.port > 65535 ||
        !isPlainObject(remotePipe.srtpParameters)) {
      throw new Error("MESH_REMOTE_PIPE_INVALID_AFTER_RESET");
    }
  }
  if (!state.transportConnected) {
    await state.transport.connect({
      ip: peer.meshAddress,
      port: remotePipe.port,
      srtpParameters: remotePipe.srtpParameters,
    });
    state.transportConnected = true;
    state.remotePipeId = remotePipe.pipeId;
    state.remotePort = remotePipe.port;
  }
  const localSrtp = state.transport.srtpParameters;
  if (!isPlainObject(localSrtp)) throw new Error("MESH_LOCAL_SRTP_NOT_AVAILABLE");
  await callPeer(
    peer,
    "/internal/v1/rooms/" + encodeURIComponent(room.id) + "/pipes/connect",
    {
      roomId: room.id,
      pipeId: remotePipe.pipeId,
      peerPipeId: state.pipeId,
      port: state.transport.tuple.localPort,
      srtpParameters: localSrtp,
    },
  );
  state.connected = true;
  state.remoteConnected = true;
  state.lastProbeAt = Date.now();
  state.probeFailures = 0;
  peerLatencyMs.set(peer.nodeId, Date.now() - started);
  emit("media.mesh.pipe.connected", {
    roomId: room.id,
    peerNodeId: peer.nodeId,
    peerRegion: peer.region,
    linkSetupMs: Date.now() - started,
  });
  await syncProducersToPeer(room, state);
}

async function ensureMeshLinks(room) {
  if (config.peers.length === 0) return;
  if (room.meshLinkPromise) return room.meshLinkPromise;
  room.meshLinkPromise = (async () => {
    for (const peer of config.peers) {
      try {
        await ensurePeerPipe(room, peer);
      } catch (error) {
        log("warn", "MESH_LINK_UNAVAILABLE", {
          roomId: room.id,
          peerNodeId: peer.nodeId,
          errorCode: safeErrorCode(error),
        });
        emit("media.mesh.link.degraded", {
          roomId: room.id,
          peerNodeId: peer.nodeId,
          errorCode: safeErrorCode(error),
        });
      }
    }
  })().finally(() => {
    room.meshLinkPromise = null;
  });
  return room.meshLinkPromise;
}

function notifyRoom(room, type, data, exceptPeerId) {
  for (const recipient of room.peers) {
    if (recipient.id === exceptPeerId || !recipient.authed || recipient.ws.readyState !== WebSocket.OPEN) continue;
    sendNotification(recipient, type, data);
  }
}

function sendNotification(peer, type, data) {
  if (peer.ws.readyState !== WebSocket.OPEN) return;
  try { peer.ws.send(JSON.stringify({ type, data })); } catch { /* socket is closing */ }
}

function sendResponse(peer, id, ok, data, errorCode) {
  if (peer.ws.readyState !== WebSocket.OPEN) return;
  const response = ok
    ? { id, type: "response", ok: true, data }
    : { id, type: "response", ok: false, error: { code: errorCode || "CITEMESH_REQUEST_FAILED" } };
  try { peer.ws.send(JSON.stringify(response)); } catch { /* socket is closing */ }
}

function describeProducer(record) {
  return {
    producerId: record.producer.id,
    kind: record.producer.kind,
    participantId: record.ownerPeerId,
    ownerUserId: record.ownerUserId,
    originNodeId: record.originNodeId,
    originRegion: record.originRegion,
    mirrored: record.mirrored,
    appData: record.publicAppData,
  };
}

async function removeProducer(room, record, reason) {
  if (!room.producers.has(record.producer.id)) return;
  room.producers.delete(record.producer.id);
  if (record.mirrored) {
    room.mirroredProducerIds.delete(record.originNodeId + ":" + record.originProducerId);
    counters.relayMirrorsClosed += 1;
  } else {
    counters.producersClosed += 1;
    for (const state of room.meshPipes.values()) {
      const consumer = state.consumers.get(record.producer.id);
      if (consumer) {
        try { consumer.close(); } catch { /* cleanup */ }
        state.consumers.delete(record.producer.id);
        state.mirrors.delete(record.producer.id);
      }
      const remote = peerRecord(state.peerNodeId);
      if (state.connected && state.remotePipeId && remote) {
        void callPeer(remote,
          "/internal/v1/rooms/" + encodeURIComponent(room.id) + "/producers/unmirror",
          { roomId: room.id, pipeId: state.remotePipeId, originProducerId: record.producer.id },
        ).catch((error) => {
          log("warn", "MESH_PRODUCER_UNMIRROR_FAILED", {
            roomId: room.id,
            peerNodeId: state.peerNodeId,
            errorCode: safeErrorCode(error),
          });
        });
      }
    }
  }
  notifyRoom(room, "producer.closed", {
    producerId: record.producer.id,
    originNodeId: record.originNodeId,
    originProducerId: record.originProducerId,
    reason,
  });
  emit(record.mirrored ? "media.mesh.producer.unmirrored" : "media.producer.closed", {
    roomId: room.id,
    producerId: record.producer.id,
    mirrored: record.mirrored,
    reason,
  });
  room.lastActivityAt = Date.now();
}

async function createLocalProducer(peer, payload) {
  const room = peer.room;
  if (!room || !peer.sendTransport) throw new Error("SEND_TRANSPORT_REQUIRED");
  if (!["audio", "video"].includes(payload.kind)) throw new Error("MEDIA_KIND_INVALID");
  if (!isPlainObject(payload.rtpParameters)) throw new Error("RTP_PARAMETERS_INVALID");
  if (peer.producers.size >= MAX_PRODUCERS_PER_PEER) throw new Error("PRODUCER_LIMIT_EXCEEDED");
  const producer = await peer.sendTransport.produce({
    kind: payload.kind,
    rtpParameters: payload.rtpParameters,
    appData: { citemeshPeerId: peer.id, source: payload.kind },
  });
  const record = {
    producer,
    ownerPeerId: peer.id,
    ownerUserId: peer.userId,
    originNodeId: config.nodeId,
    originProducerId: producer.id,
    originRegion: config.region,
    mirrored: false,
    publicAppData: { source: payload.kind },
  };
  room.producers.set(producer.id, record);
  peer.producers.add(producer.id);
  counters.producersCreated += 1;
  producer.on("transportclose", () => { void removeProducer(room, record, "TRANSPORT_CLOSED"); });
  producer.observer.on("close", () => { void removeProducer(room, record, "PRODUCER_CLOSED"); });
  notifyRoom(room, "producer.new", describeProducer(record), peer.id);
  emit("media.producer.created", { roomId: room.id, producerId: producer.id, kind: producer.kind });
  room.lastActivityAt = Date.now();
  for (const state of room.meshPipes.values()) {
    void syncProducerToPeer(room, record, state);
  }
  return { producerId: producer.id, kind: producer.kind };
}

async function handleInternalRequest(req, res, pathname, origin) {
  const rawBody = await readRawBody(req, MAX_INTERNAL_BODY_BYTES);
  let sourceNodeId;
  try {
    sourceNodeId = verifyInternalRequest(req, rawBody);
  } catch (error) {
    sendProblem(res, 401, safeErrorCode(error), "La autenticación entre nodos CITEMESH falló.", origin);
    return;
  }

  let body;
  try { body = parseJsonObject(rawBody); } catch {
    sendProblem(res, 400, "INTERNAL_BODY_INVALID", "Se requiere un objeto JSON.", origin);
    return;
  }
  const pingMatch = pathname === "/internal/v1/mesh/ping";
  const ensureMatch = pathname.match(/^\/internal\/v1\/rooms\/([0-9a-f-]{36})\/pipes\/ensure$/iu);
  const connectMatch = pathname.match(/^\/internal\/v1\/rooms\/([0-9a-f-]{36})\/pipes\/connect$/iu);
  const resetMatch = pathname.match(/^\/internal\/v1\/rooms\/([0-9a-f-]{36})\/pipes\/reset$/iu);
  const mirrorMatch = pathname.match(/^\/internal\/v1\/rooms\/([0-9a-f-]{36})\/producers\/mirror$/iu);
  const unmirrorMatch = pathname.match(/^\/internal\/v1\/rooms\/([0-9a-f-]{36})\/producers\/unmirror$/iu);
  try {
    if (req.method !== "POST" || !body.roomId || !ROOM_ID_RE.test(body.roomId)) throw new Error("INTERNAL_ROUTE_INVALID");

    if (pingMatch) {
      if (body.nodeId !== sourceNodeId) throw new Error("MESH_PING_NODE_ID_MISMATCH");
      sendJson(res, 200, {
        success: true,
        data: { nodeId: config.nodeId, region: config.region, checkedAt: new Date().toISOString() },
      }, origin);
      return;
    }

    if (ensureMatch) {
      if (body.roomId !== ensureMatch[1]) throw new Error("INTERNAL_ROOM_MISMATCH");
      const room = await getOrCreateRoom(body.roomId);
      const peer = peerRecord(sourceNodeId);
      if (!peer) throw new Error("INTERNAL_PEER_NOT_TRUSTED");
      if (body.resetExisting === true && typeof body.expectedRemotePipeId === "string") {
        const current = room.meshPipes.get(sourceNodeId);
        if (current && current.pipeId === body.expectedRemotePipeId) {
          try { current.transport?.close(); } catch { /* stale transport cleanup */ }
          room.meshPipes.delete(sourceNodeId);
        }
      }
      const info = await ensurePipeForIncoming(room, sourceNodeId);
      room.lastActivityAt = Date.now();
      sendJson(res, 200, { success: true, data: info }, origin);
      emit("media.mesh.pipe.requested", { roomId: room.id, peerNodeId: sourceNodeId });
      return;
    }

    if (connectMatch) {
      if (body.roomId !== connectMatch[1] || typeof body.pipeId !== "string" ||
          !Number.isInteger(body.port) || body.port < 1 || body.port > 65535 ||
          !isPlainObject(body.srtpParameters)) throw new Error("MESH_PIPE_CONNECT_INVALID");
      const room = getRoomOrThrow(body.roomId);
      const state = room.meshPipes.get(sourceNodeId);
      const peer = peerRecord(sourceNodeId);
      if (!state || state.pipeId !== body.pipeId || !peer) throw new Error("MESH_PIPE_NOT_FOUND");
      if (state.remoteConnected) {
        if (state.remotePipeId !== body.peerPipeId || state.remotePort !== body.port) {
          throw new Error("MESH_PIPE_ALREADY_CONNECTED_TO_OTHER_ENDPOINT");
        }
        sendJson(res, 200, { success: true, data: { connected: true, alreadyConnected: true } }, origin);
        return;
      }
      if (state.transportConnected) {
        // Both regions may initiate a room link at the same time. If this
        // transport already connected to that exact peer, accept the reciprocal
        // handshake instead of calling PipeTransport.connect() twice.
        if (state.remotePipeId !== body.peerPipeId || state.remotePort !== body.port) {
          throw new Error("MESH_PIPE_ALREADY_CONNECTED_TO_OTHER_ENDPOINT");
        }
      } else {
        await state.transport.connect({
          ip: peer.meshAddress,
          port: body.port,
          srtpParameters: body.srtpParameters,
        });
        state.remotePipeId = typeof body.peerPipeId === "string" ? body.peerPipeId : null;
        state.remotePort = body.port;
        state.transportConnected = true;
      }
      state.remoteConnected = true;
      state.connected = true;
      room.lastActivityAt = Date.now();
      sendJson(res, 200, { success: true, data: { connected: true } }, origin);
      emit("media.mesh.pipe.connected", { roomId: room.id, peerNodeId: sourceNodeId });
      void syncProducersToPeer(room, state);
      return;
    }

    if (resetMatch) {
      if (body.roomId !== resetMatch[1] || typeof body.expectedPeerPipeId !== "string") {
        throw new Error("MESH_PIPE_RESET_INVALID");
      }
      const room = rooms.get(body.roomId);
      const state = room?.meshPipes.get(sourceNodeId);
      if (!state) {
        sendJson(res, 200, { success: true, data: { reset: false, reason: "PIPE_NOT_FOUND" } }, origin);
        return;
      }
      if (state.remotePipeId !== body.expectedPeerPipeId) {
        sendJson(res, 200, { success: true, data: { reset: false, reason: "PIPE_ID_MISMATCH" } }, origin);
        return;
      }
      try { state.transport?.close(); } catch { /* already closed */ }
      room.meshPipes.delete(sourceNodeId);
      sendJson(res, 200, { success: true, data: { reset: true } }, origin);
      emit("media.mesh.pipe.remote_reset", { roomId: room.id, peerNodeId: sourceNodeId });
      return;
    }

    if (mirrorMatch) {
      if (body.roomId !== mirrorMatch[1] || typeof body.pipeId !== "string" ||
          typeof body.originProducerId !== "string" || body.originProducerId.length > 128 ||
          !["audio", "video"].includes(body.kind) ||
          typeof body.ownerUserId !== "string" || !isPlainObject(body.rtpParameters)) {
        throw new Error("MESH_MIRROR_PAYLOAD_INVALID");
      }
      const room = getRoomOrThrow(body.roomId);
      const state = room.meshPipes.get(sourceNodeId);
      if (!state || !state.connected || state.pipeId !== body.pipeId) throw new Error("MESH_PIPE_NOT_CONNECTED");
      const mirrorKey = sourceNodeId + ":" + body.originProducerId;
      const existingId = room.mirroredProducerIds.get(mirrorKey);
      if (existingId && room.producers.has(existingId)) {
        sendJson(res, 200, { success: true, data: { producerId: existingId, alreadyMirrored: true } }, origin);
        return;
      }
      const producer = await state.transport.produce({
        kind: body.kind,
        rtpParameters: body.rtpParameters,
        appData: {
          citemeshMirrored: true,
          citemeshOriginNodeId: sourceNodeId,
          citemeshOriginProducerId: body.originProducerId,
        },
      });
      const record = {
        producer,
        ownerPeerId: null,
        ownerUserId: body.ownerUserId,
        originNodeId: sourceNodeId,
        originProducerId: body.originProducerId,
        originRegion: peerRecord(sourceNodeId)?.region ?? "unknown",
        mirrored: true,
        publicAppData: { source: body.kind, mesh: true },
      };
      room.producers.set(producer.id, record);
      room.mirroredProducerIds.set(mirrorKey, producer.id);
      counters.relayMirrorsCreated += 1;
      producer.on("transportclose", () => { void removeProducer(room, record, "MESH_TRANSPORT_CLOSED"); });
      producer.observer.on("close", () => { void removeProducer(room, record, "MESH_PRODUCER_CLOSED"); });
      notifyRoom(room, "producer.new", describeProducer(record), undefined);
      room.lastActivityAt = Date.now();
      sendJson(res, 200, { success: true, data: { producerId: producer.id } }, origin);
      emit("media.mesh.producer.mirrored", {
        roomId: room.id,
        sourceNodeId,
        originProducerId: body.originProducerId,
        producerId: producer.id,
        kind: producer.kind,
      });
      return;
    }

    if (unmirrorMatch) {
      if (body.roomId !== unmirrorMatch[1] || typeof body.pipeId !== "string" ||
          typeof body.originProducerId !== "string") throw new Error("MESH_UNMIRROR_PAYLOAD_INVALID");
      const room = rooms.get(body.roomId);
      const state = room?.meshPipes.get(sourceNodeId);
      if (!room || !state || state.pipeId !== body.pipeId) throw new Error("MESH_PIPE_NOT_FOUND");
      const mirrorKey = sourceNodeId + ":" + body.originProducerId;
      const producerId = room.mirroredProducerIds.get(mirrorKey);
      const record = producerId ? room.producers.get(producerId) : undefined;
      if (record) {
        try { record.producer.close(); } catch { /* already closed */ }
        await removeProducer(room, record, "MESH_UNMIRROR_REQUESTED");
      }
      sendJson(res, 200, { success: true, data: { closed: Boolean(record) } }, origin);
      return;
    }

    sendProblem(res, 404, "INTERNAL_ROUTE_NOT_FOUND", "Ruta interna no reconocida.", origin);
  } catch (error) {
    const code = safeErrorCode(error);
    sendProblem(res, code === "ROOM_NOT_FOUND" ? 404 : 409, code, "La operación entre nodos CITEMESH no se pudo completar.", origin);
  }
}

function createTransportOptions(transport) {
  return {
    id: transport.id,
    iceParameters: transport.iceParameters,
    iceCandidates: transport.iceCandidates,
    dtlsParameters: transport.dtlsParameters,
    sctpParameters: transport.sctpParameters,
  };
}

async function createWebRtcTransport(peer, direction) {
  if (!peer.room || !["send", "recv"].includes(direction)) throw new Error("TRANSPORT_DIRECTION_INVALID");
  if (peer.transports.size >= MAX_TRANSPORTS_PER_PEER) throw new Error("TRANSPORT_LIMIT_EXCEEDED");
  const transport = await peer.room.router.createWebRtcTransport({
    listenInfos: [
      { protocol: "udp", ip: config.bindIp, announcedAddress: config.announcedAddress },
      { protocol: "tcp", ip: config.bindIp, announcedAddress: config.announcedAddress },
    ],
    enableUdp: true,
    enableTcp: true,
    preferUdp: true,
    initialAvailableOutgoingBitrate: 1_000_000,
    minimumAvailableOutgoingBitrate: 100_000,
    maxIncomingBitrate: 5_000_000,
    appData: { citemeshPeerId: peer.id, direction },
  });
  peer.transports.set(transport.id, transport);
  if (direction === "send") peer.sendTransport = transport;
  if (direction === "recv") peer.recvTransport = transport;
  transport.observer.on("close", () => {
    peer.transports.delete(transport.id);
    if (peer.sendTransport === transport) peer.sendTransport = null;
    if (peer.recvTransport === transport) peer.recvTransport = null;
  });
  transport.on("dtlsstatechange", (state) => {
    if (state === "closed") {
      try { transport.close(); } catch { /* already closed */ }
    }
  });
  return createTransportOptions(transport);
}

async function consumeProducer(peer, payload) {
  const room = peer.room;
  if (!room || !peer.recvTransport) throw new Error("RECV_TRANSPORT_REQUIRED");
  if (peer.consumers.size >= MAX_CONSUMERS_PER_PEER) throw new Error("CONSUMER_LIMIT_EXCEEDED");
  if (typeof payload.producerId !== "string" || !isPlainObject(payload.rtpCapabilities)) {
    throw new Error("CONSUMER_PAYLOAD_INVALID");
  }
  const record = room.producers.get(payload.producerId);
  if (!record || record.ownerPeerId === peer.id) throw new Error("PRODUCER_NOT_AVAILABLE");
  if (!room.router.canConsume({ producerId: record.producer.id, rtpCapabilities: payload.rtpCapabilities })) {
    throw new Error("PRODUCER_NOT_CONSUMABLE");
  }
  const consumer = await peer.recvTransport.consume({
    producerId: record.producer.id,
    rtpCapabilities: payload.rtpCapabilities,
    paused: true,
    appData: { citemeshPeerId: peer.id, citemeshProducerId: record.producer.id },
  });
  peer.consumers.set(consumer.id, consumer);
  counters.consumersCreated += 1;
  consumer.on("transportclose", () => peer.consumers.delete(consumer.id));
  consumer.on("producerclose", () => {
    peer.consumers.delete(consumer.id);
    sendNotification(peer, "producer.closed", { producerId: record.producer.id, reason: "PRODUCER_CLOSED" });
  });
  return {
    id: consumer.id,
    producerId: record.producer.id,
    kind: consumer.kind,
    rtpParameters: consumer.rtpParameters,
    type: consumer.type,
    producerPaused: consumer.producerPaused,
    appData: record.publicAppData,
    originRegion: record.originRegion,
  };
}

function getRoomProducers(peer) {
  return [...peer.room.producers.values()]
    .filter((record) => record.ownerPeerId !== peer.id && !record.producer.closed)
    .map(describeProducer);
}

async function runSignalCommand(peer, message) {
  const type = message.type;
  const data = isPlainObject(message.data) ? message.data : {};
  switch (type) {
    case "room.getProducers":
      return { producers: getRoomProducers(peer) };
    case "transport.create":
      return createWebRtcTransport(peer, data.direction);
    case "transport.connect": {
      const transport = peer.transports.get(data.transportId);
      if (!transport || !isPlainObject(data.dtlsParameters)) throw new Error("TRANSPORT_NOT_OWNED");
      await transport.connect({ dtlsParameters: data.dtlsParameters });
      return { connected: true };
    }
    case "producer.create":
      if (!peer.sendTransport || data.transportId !== peer.sendTransport.id) throw new Error("SEND_TRANSPORT_NOT_OWNED");
      return createLocalProducer(peer, data);
    case "producer.consume":
      if (!peer.recvTransport || data.transportId !== peer.recvTransport.id) throw new Error("RECV_TRANSPORT_NOT_OWNED");
      return consumeProducer(peer, data);
    case "consumer.resume": {
      const consumer = peer.consumers.get(data.consumerId);
      if (!consumer) throw new Error("CONSUMER_NOT_OWNED");
      await consumer.resume();
      return { resumed: true };
    }
    case "consumer.close": {
      const consumer = peer.consumers.get(data.consumerId);
      if (consumer) {
        peer.consumers.delete(data.consumerId);
        consumer.close();
      }
      return { closed: true };
    }
    case "producer.close": {
      const record = peer.room.producers.get(data.producerId);
      if (!record || record.ownerPeerId !== peer.id || record.mirrored) throw new Error("PRODUCER_NOT_OWNED");
      record.producer.close();
      await removeProducer(peer.room, record, "OWNER_CLOSED");
      peer.producers.delete(data.producerId);
      return { closed: true };
    }
    case "telemetry.report": {
      const sample = data.sample;
      if (!isPlainObject(sample)) throw new Error("TELEMETRY_SAMPLE_INVALID");
      const fields = ["rttMs", "jitterMs", "packetLossPct", "availableOutgoingBitrateBps", "outgoingBitrateBps", "videoFps"];
      for (const field of fields) {
        if (sample[field] !== null && sample[field] !== undefined &&
            (typeof sample[field] !== "number" || !Number.isFinite(sample[field]) || sample[field] < 0)) {
          throw new Error("TELEMETRY_SAMPLE_INVALID");
        }
      }
      if (sample.rttMs > 60000 || sample.jitterMs > 60000 || sample.packetLossPct > 100 || sample.videoFps > 240) {
        throw new Error("TELEMETRY_SAMPLE_OUT_OF_RANGE");
      }
      publishMetricSample(peer.room, peer.userId, {
        sampledAtMs: Date.now(),
        rttMs: sample.rttMs ?? null,
        jitterMs: sample.jitterMs ?? null,
        packetLossPct: sample.packetLossPct ?? null,
        availableOutgoingBitrateBps: sample.availableOutgoingBitrateBps ?? null,
        outgoingBitrateBps: sample.outgoingBitrateBps ?? null,
        videoFps: sample.videoFps ?? null,
      });
      return { accepted: true };
    }
    case "room.leave":
      return { leaving: true };
    default:
      throw new Error("SIGNAL_COMMAND_NOT_ALLOWED");
  }
}

async function authenticateSignalPeer(peer, message) {
  const data = isPlainObject(message.data) ? message.data : {};
  const claims = verifyJoinToken(data.token);
  const room = await getOrCreateRoom(claims.roomId);
  if (room.peers.size >= config.maxParticipantsPerRoom) throw new Error("ROOM_PARTICIPANT_CAPACITY_EXCEEDED");
  peer.id = randomUUID();
  peer.userId = claims.sub;
  peer.role = claims.role;
  peer.roomId = claims.roomId;
  peer.room = room;
  peer.claims = claims;
  peer.authed = true;
  peer.transports = new Map();
  peer.producers = new Set();
  peer.consumers = new Map();
  peer.sendTransport = null;
  peer.recvTransport = null;
  room.peers.add(peer);
  peerById.set(peer.id, peer);
  room.lastActivityAt = Date.now();
  emit("media.room.participant.joined", { roomId: room.id, participantId: peer.id, role: peer.role });
  notifyRoom(room, "participant.joined", { participantId: peer.id, count: room.peers.size }, peer.id);
  const result = {
    peerId: peer.id,
    roomId: room.id,
    nodeId: config.nodeId,
    region: config.region,
    rtpCapabilities: room.router.rtpCapabilities,
    participants: room.peers.size,
  };
  void ensureMeshLinks(room);
  return result;
}

async function closePeer(peer, reason) {
  if (peer.closing) return;
  peer.closing = true;
  const room = peer.room;
  if (room) {
    for (const producerId of [...peer.producers]) {
      const record = room.producers.get(producerId);
      if (record) {
        try { record.producer.close(); } catch { /* cleanup */ }
        await removeProducer(room, record, reason);
      }
    }
    for (const consumer of peer.consumers.values()) {
      try { consumer.close(); } catch { /* cleanup */ }
    }
    peer.consumers.clear();
    for (const transport of peer.transports.values()) {
      try { transport.close(); } catch { /* cleanup */ }
    }
    peer.transports.clear();
    room.peers.delete(peer);
    room.lastActivityAt = Date.now();
    notifyRoom(room, "participant.left", { participantId: peer.id, count: room.peers.size }, undefined);
    emit("media.room.participant.left", { roomId: room.id, participantId: peer.id, reason });
  }
  peerById.delete(peer.id);
}

async function handleSocketMessage(peer, rawBuffer) {
  const started = Date.now();
  counters.wsRequests += 1;
  let message;
  try {
    if (rawBuffer.byteLength > MAX_SIGNAL_MESSAGE_BYTES) throw new Error("SIGNAL_MESSAGE_TOO_LARGE");
    message = parseJsonObject(rawBuffer.toString("utf8"), "SIGNAL_JSON_INVALID");
    if (typeof message.id !== "string" || message.id.length < 1 || message.id.length > 128 ||
        typeof message.type !== "string" || message.type.length < 1 || message.type.length > 64) {
      throw new Error("SIGNAL_ENVELOPE_INVALID");
    }
    if (!checkRateLimit(signalRate, peer.ip, SIGNAL_RATE_LIMIT, HTTP_RATE_WINDOW_MS)) {
      throw new Error("SIGNAL_RATE_LIMITED");
    }

    if (!peer.authed) {
      if (message.type !== "auth") throw new Error("AUTH_REQUIRED");
      const result = await authenticateSignalPeer(peer, message);
      sendResponse(peer, message.id, true, result);
      return;
    }

    if (message.type === "auth") throw new Error("ALREADY_AUTHENTICATED");
    const result = await runSignalCommand(peer, message);
    sendResponse(peer, message.id, true, result);
    if (message.type === "room.leave") {
      await closePeer(peer, "USER_LEFT");
      peer.ws.close(1000, "left");
    }
  } catch (error) {
    counters.wsRequestErrors += 1;
    const code = safeErrorCode(error);
    sendResponse(peer, message?.id ?? "", false, null, code);
    emit("media.signal.request.denied", { code, command: typeof message?.type === "string" ? message.type : "unknown" });
  } finally {
    const latency = Math.max(0, Date.now() - started);
    requestLatencySamples.push(latency);
    if (requestLatencySamples.length > MAX_SAMPLE_HISTORY) requestLatencySamples.shift();
  }
}

async function createWorkers() {
  for (let index = 0; index < config.workerCount; index += 1) {
    const worker = await mediasoup.createWorker({
      logLevel: optionalEnv("MEDIASOUP_LOG_LEVEL", "warn"),
      rtcMinPort: config.rtcMinPort,
      rtcMaxPort: config.rtcMaxPort,
      logTags: ["ice", "dtls", "rtp", "srtp", "rtcp", "rtx", "bwe", "score"],
    });
    worker.on("died", () => {
      log("fatal", "MEDIASOUP_WORKER_DIED", { workerId: worker.pid });
      process.exitCode = 1;
      setTimeout(() => process.exit(1), 1000).unref();
    });
    workers.push(worker);
  }
}

function requireMetricsAuth(req) {
  if (!config.metricsToken) return process.env.NODE_ENV !== "production";
  const actual = req.headers["x-citemesh-metrics-token"];
  return typeof actual === "string" && safeCompare(actual, config.metricsToken);
}

function prometheusMetrics() {
  const snapshot = getNodeSnapshot();
  const lines = [
    "# HELP citemesh_sfu_up Whether the regional CITEMESH SFU process is alive.",
    "# TYPE citemesh_sfu_up gauge",
    "citemesh_sfu_up 1",
    "# HELP citemesh_sfu_active_rooms Number of active local room routers.",
    "# TYPE citemesh_sfu_active_rooms gauge",
    "citemesh_sfu_active_rooms " + snapshot.activeRooms,
    "# HELP citemesh_sfu_participants Number of connected local participants.",
    "# TYPE citemesh_sfu_participants gauge",
    "citemesh_sfu_participants " + snapshot.participants,
    "# HELP citemesh_sfu_producers Number of local and relayed media producers.",
    "# TYPE citemesh_sfu_producers gauge",
    "citemesh_sfu_producers " + snapshot.producers,
    "# HELP citemesh_sfu_mesh_links Number of connected peer regions.",
    "# TYPE citemesh_sfu_mesh_links gauge",
    "citemesh_sfu_mesh_links " + snapshot.meshLinks.length,
  ];
  for (const [name, value] of Object.entries(counters)) {
    lines.push("citemesh_sfu_" + name.toLowerCase() + "_total " + value);
  }
  if (snapshot.serverP95LatencyMs !== null) lines.push("citemesh_sfu_request_latency_p95_ms " + snapshot.serverP95LatencyMs);
  if (snapshot.packetLossPct !== null) lines.push("citemesh_sfu_packet_loss_p50_percent " + snapshot.packetLossPct);
  return lines.join("\n") + "\n";
}

async function handleHttp(req, res) {
  const parsed = new URL(req.url ?? "/", "http://citemesh.local");
  const pathname = parsed.pathname;
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
  if (!checkRateLimit(httpRate, requestIp(req), HTTP_RATE_LIMIT, HTTP_RATE_WINDOW_MS) && !pathname.startsWith("/internal/")) {
    sendProblem(res, 429, "HTTP_RATE_LIMITED", "Se superó el límite de solicitudes.", origin);
    return;
  }

  if (req.method === "OPTIONS") {
    if (!allowOrigin(origin)) return sendProblem(res, 403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.", origin);
    res.writeHead(204, { ...corsHeaders(origin), "Cache-Control": "no-store" });
    res.end();
    return;
  }

  if (pathname.startsWith("/internal/")) {
    await handleInternalRequest(req, res, pathname, origin);
    return;
  }

  if (req.method === "GET" && pathname === "/healthz") {
    return sendJson(res, 200, {
      status: getNodeSnapshot().health,
      nodeId: config.nodeId,
      region: config.region,
      version: VERSION,
      activeRooms: rooms.size,
      participants: getNodeSnapshot().participants,
      checkedAt: new Date().toISOString(),
    }, origin);
  }

  if (req.method === "GET" && pathname === "/metrics") {
    if (!requireMetricsAuth(req)) return sendProblem(res, 401, "METRICS_AUTH_REQUIRED", "Se requiere autenticación de monitorización.", origin);
    res.writeHead(200, {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(origin),
    });
    res.end(prometheusMetrics());
    return;
  }

  if (req.method === "GET" && pathname === "/app") {
    if (!allowOrigin(origin) && origin) return sendProblem(res, 403, "ORIGIN_NOT_ALLOWED", "Origen no autorizado.", origin);
    let html = await readFile(path.join(HERE, "../public/index.html"), "utf8");
    html = html.replace("__CITEMESH_PARENT_ORIGINS__", JSON.stringify(config.parentOrigins));
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' wss: https:; media-src 'self' blob:; img-src 'self' data:; frame-ancestors " + config.parentOrigins.join(" "),
    });
    res.end(html);
    return;
  }

  if (req.method === "GET" && pathname === "/assets/citemesh-client.js") {
    const js = await readFile(path.join(HERE, "../public/citemesh-client.js"));
    res.writeHead(200, {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      ...corsHeaders(origin),
    });
    res.end(js);
    return;
  }

  sendProblem(res, 404, "ROUTE_NOT_FOUND", "Ruta CITEMESH no encontrada.", origin);
}

function createUpgradeHandler(server, wss) {
  server.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url ?? "/", "http://citemesh.local");
    const origin = typeof req.headers.origin === "string" ? req.headers.origin : "";
    if (url.pathname !== "/ws" || !(allowOrigin(origin) || origin === config.publicHttpUrl)) {
      counters.wsRejected += 1;
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    if (!checkRateLimit(signalRate, requestIp(req), 40, HTTP_RATE_WINDOW_MS)) {
      counters.wsRejected += 1;
      socket.write("HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  });
}

async function startHeartbeat() {
  if (!config.controlPlaneUrl) {
    log("warn", "CONTROL_PLANE_HEARTBEAT_DISABLED");
    return;
  }
  try {
    const snapshot = getNodeSnapshot();
    await callControlPlane(snapshot);
    lastHeartbeatErrorCode = null;
  } catch (error) {
    lastHeartbeatErrorCode = safeErrorCode(error);
    log("warn", "CONTROL_PLANE_HEARTBEAT_FAILED", { errorCode: lastHeartbeatErrorCode });
  }
}

async function sweepIdleRooms() {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.peers.size !== 0 || now - room.lastActivityAt < ROOM_IDLE_RETENTION_MS) continue;
    for (const state of room.meshPipes.values()) {
      for (const consumer of state.consumers.values()) {
        try { consumer.close(); } catch { /* cleanup */ }
      }
      try { state.transport?.close(); } catch { /* cleanup */ }
    }
    room.meshPipes.clear();
    for (const record of room.producers.values()) {
      try { record.producer.close(); } catch { /* cleanup */ }
    }
    room.producers.clear();
    try { room.router.close(); } catch { /* cleanup */ }
    rooms.delete(room.id);
    emit("media.room.closed.idle", { roomId: room.id });
  }
}

const httpServer = createServer((req, res) => {
  void handleHttp(req, res).catch((error) => {
    const code = safeErrorCode(error);
    if (!res.headersSent) sendProblem(res, error.status ?? 500, code, "El SFU no pudo completar la solicitud.", "");
    else res.destroy();
    log("error", "HTTP_HANDLER_FAILED", { code });
  });
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: MAX_SIGNAL_MESSAGE_BYTES,
  perMessageDeflate: false,
  clientTracking: true,
});

createUpgradeHandler(httpServer, wss);

wss.on("connection", (ws, req) => {
  counters.wsConnections += 1;
  const peer = {
    id: randomUUID(),
    ws,
    ip: requestIp(req),
    authed: false,
    closing: false,
    room: null,
    roomId: null,
    userId: null,
    role: null,
    transports: new Map(),
    producers: new Set(),
    consumers: new Map(),
    sendTransport: null,
    recvTransport: null,
    claims: null,
  };
  const authDeadline = setTimeout(() => {
    if (!peer.authed && ws.readyState === WebSocket.OPEN) ws.close(4401, "authentication required");
  }, 5000);
  ws.on("message", (raw) => {
    if (peer.authed && peer.userId && !checkRateLimit(signalRate, peer.userId, SIGNAL_RATE_LIMIT, HTTP_RATE_WINDOW_MS)) {
      ws.close(4429, "rate limited");
      return;
    }
    void handleSocketMessage(peer, Buffer.isBuffer(raw) ? raw : Buffer.from(raw));
    if (peer.authed) clearTimeout(authDeadline);
  });
  ws.on("close", () => {
    clearTimeout(authDeadline);
    void closePeer(peer, "SOCKET_CLOSED");
  });
  ws.on("error", () => {
    counters.wsRequestErrors += 1;
    void closePeer(peer, "SOCKET_ERROR");
  });
});

async function boot() {
  await createWorkers();
  httpServer.listen(config.httpPort, config.bindHost, () => {
    log("info", "CITEMESH_SFU_LISTENING", {
      region: config.region,
      httpPort: config.httpPort,
      workerCount: workers.length,
      peerRegions: config.peers.map((peer) => peer.region),
      nodeVersion: process.version,
    });
    emit("media.sfu.started", { region: config.region, workerCount: workers.length });
  });

  if (config.controlPlaneUrl) {
    await startHeartbeat();
    heartbeatTimer = setInterval(() => { void startHeartbeat(); }, config.heartbeatIntervalMs);
  }
  sweepTimer = setInterval(() => { void sweepIdleRooms(); }, 30_000);
  meshHealthTimer = setInterval(() => {
    for (const room of rooms.values()) {
      if (room.peers.size > 0) void ensureMeshLinks(room);
    }
  }, 10_000);
}

async function shutdown(signal) {
  log("info", "CITEMESH_SFU_SHUTDOWN", { signal });
  if (heartbeatTimer) clearInterval(heartbeatTimer);
  if (sweepTimer) clearInterval(sweepTimer);
  if (meshHealthTimer) clearInterval(meshHealthTimer);
  for (const peer of peerById.values()) {
    try { peer.ws.close(1001, "server shutting down"); } catch { /* shutdown */ }
    await closePeer(peer, "SERVER_SHUTDOWN");
  }
  for (const room of rooms.values()) {
    for (const state of room.meshPipes.values()) {
      try { state.transport?.close(); } catch { /* shutdown */ }
    }
    try { room.router.close(); } catch { /* shutdown */ }
  }
  for (const worker of workers) {
    try { worker.close(); } catch { /* shutdown */ }
  }
  await new Promise((resolve) => httpServer.close(resolve));
  process.exit(0);
}

process.on("SIGTERM", () => { void shutdown("SIGTERM"); });
process.on("SIGINT", () => { void shutdown("SIGINT"); });

boot().catch((error) => {
  log("fatal", "CITEMESH_SFU_START_FAILED", { errorCode: safeErrorCode(error) });
  process.exit(1);
});
