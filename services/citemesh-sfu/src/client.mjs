import { Device } from "mediasoup-client";
import {
  initialCitemeshAdaptiveState,
  summarizeCitemeshRtcStats,
  updateCitemeshAdaptivePolicy,
} from "../../isabella/src/fabric/citemesh-media-mesh.ts";

const parentMeta = document.querySelector('meta[name="citemesh-parent-origins"]');
let trustedParentOrigins = [];
try {
  trustedParentOrigins = JSON.parse(parentMeta?.getAttribute("content") || "[]");
} catch {
  trustedParentOrigins = [];
}

const $ = (id) => document.getElementById(id);
const stateLabel = $("connection-state");
const regionLabel = $("region-label");
const notice = $("notice");
const errorBox = $("error");
const joinButton = $("join-button");
const cameraButton = $("camera-button");
const micButton = $("mic-button");
const leaveButton = $("leave-button");
const localMedia = $("local-media");
const remoteMedia = $("remote-media");

let acceptedParentOrigin = null;
let initialized = false;
let ws = null;
let pendingRequests = new Map();
let requestSequence = 0;
let device = null;
let sendTransport = null;
let recvTransport = null;
let localStream = null;
let videoProducers = [];
let audioProducers = [];
let consumersByProducerId = new Map();
let consumingProducerIds = new Set();
let lastStatsBytes = null;
let adaptiveState = initialCitemeshAdaptiveState();
let lastAppliedLayer = null;
let statsTimer = null;
let roomId = null;
let selectedRegion = null;
let ownPeerId = null;
let localVideoElement = null;
let cameraEnabled = true;
let microphoneEnabled = true;
let disconnectHandled = false;

function setStatus(text) {
  stateLabel.textContent = text;
}

function showError(code, message) {
  errorBox.hidden = false;
  errorBox.textContent = message || ("CITEMESH no pudo completar la operación: " + code);
  errorBox.dataset.code = code || "CITEMESH_ERROR";
}

function clearError() {
  errorBox.hidden = true;
  errorBox.textContent = "";
  delete errorBox.dataset.code;
}

function notifyParent(type, payload = {}) {
  if (!acceptedParentOrigin || window.parent === window) return;
  window.parent.postMessage({ type, ...payload }, acceptedParentOrigin);
}

function readyMessage() {
  if (window.parent === window) {
    setStatus("Esperando autorización temporal de TAMV");
    notice.textContent = "Abre esta sala desde el portal TAMV autenticado. No se aceptan tokens dentro de la URL.";
    return;
  }
  for (const origin of trustedParentOrigins) {
    try { window.parent.postMessage({ type: "citemesh.ready" }, origin); } catch { /* origin invalid */ }
  }
}

function rpc(type, data = {}, timeoutMs = 12_000) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return Promise.reject(new Error("SFU_WEBSOCKET_NOT_CONNECTED"));
  const id = "req-" + (++requestSequence) + "-" + Math.random().toString(16).slice(2, 10);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingRequests.delete(id);
      reject(new Error("SFU_REQUEST_TIMEOUT_" + type));
    }, timeoutMs);
    pendingRequests.set(id, {
      resolve(value) {
        clearTimeout(timer);
        resolve(value);
      },
      reject(error) {
        clearTimeout(timer);
        reject(error);
      },
    });
    try {
      ws.send(JSON.stringify({ id, type, data }));
    } catch {
      clearTimeout(timer);
      pendingRequests.delete(id);
      reject(new Error("SFU_WEBSOCKET_SEND_FAILED"));
    }
  });
}

function closePendingRequests(code) {
  for (const request of pendingRequests.values()) {
    request.reject(new Error(code));
  }
  pendingRequests.clear();
}

function formatMs(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value) + " ms" : "—";
}

function formatBitrate(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return "—";
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(2) + " Mbps";
  if (value >= 1_000) return Math.round(value / 1_000) + " kbps";
  return Math.round(value) + " bps";
}

function updateMetrics(sample, tier) {
  $("metric-rtt").textContent = formatMs(sample.rttMs);
  $("metric-jitter").textContent = formatMs(sample.jitterMs);
  $("metric-loss").textContent = typeof sample.packetLossPct === "number" ? sample.packetLossPct.toFixed(2) + "%" : "—";
  $("metric-bitrate").textContent = formatBitrate(sample.availableOutgoingBitrateBps ?? sample.outgoingBitrateBps);
  $("metric-fps").textContent = typeof sample.videoFps === "number" ? Math.round(sample.videoFps).toString() : "—";
  $("metric-tier").textContent = tier || "balanced";
}

function makeVideoCard(label, stream, local = false) {
  const card = document.createElement("div");
  card.className = "video-card";
  const video = document.createElement("video");
  video.autoplay = true;
  video.playsInline = true;
  video.muted = local;
  video.srcObject = stream;
  const caption = document.createElement("span");
  caption.className = "video-label";
  caption.textContent = label;
  card.append(video, caption);
  video.play().catch(() => {
    if (!local) setStatus("Vídeo recibido; el navegador puede requerir interacción para reproducir audio.");
  });
  return { card, video };
}

function findCandidatePairRows(stats) {
  const values = [];
  if (stats && typeof stats.forEach === "function") {
    stats.forEach((value) => values.push({ ...value }));
  } else if (stats && typeof stats.values === "function") {
    for (const value of stats.values()) values.push({ ...value });
  }
  return values;
}

function connectToSfu(token, targetRoomId, region) {
  return new Promise((resolve, reject) => {
    const target = new URL(region.wsUrl);
    const expectedSocketProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    if (target.protocol !== expectedSocketProtocol || target.host !== window.location.host ||
        target.pathname !== "/ws" || target.search || target.hash) {
      reject(new Error("SFU_ENDPOINT_MISMATCH"));
      return;
    }
    roomId = targetRoomId;
    selectedRegion = region;
    ws = new WebSocket(target.toString());
    const connectTimeout = setTimeout(() => {
      try { ws?.close(); } catch { /* timeout cleanup */ }
      reject(new Error("SFU_WEBSOCKET_CONNECT_TIMEOUT"));
    }, 10_000);

    ws.addEventListener("open", async () => {
      try {
        const auth = await rpc("auth", { token });
        device = new Device();
        await device.load({ routerRtpCapabilities: auth.rtpCapabilities });
        ownPeerId = auth.peerId;
        regionLabel.textContent = "Región " + region.region + " · RTT de selección " + Math.round(region.measuredRttMs) + " ms";
        notice.textContent = "Conectado al plano de señalización. Los medios requieren que actives cámara y micrófono.";
        setStatus("Conectado · esperando medios");
        notifyParent("citemesh.status", {
          status: "connected",
          roomId,
          nodeId: region.nodeId,
          region: region.region,
          participantId: ownPeerId,
        });
        joinButton.disabled = false;
        leaveButton.disabled = false;
        clearTimeout(connectTimeout);
        resolve(auth);
      } catch (error) {
        clearTimeout(connectTimeout);
        reject(error);
        try { ws?.close(4401, "authentication failed"); } catch { /* cleanup */ }
      }
    });

    ws.addEventListener("message", (event) => {
      let message;
      try { message = JSON.parse(String(event.data)); } catch { return; }
      if (message && typeof message.id === "string" && message.type === "response") {
        const pending = pendingRequests.get(message.id);
        if (!pending) return;
        pendingRequests.delete(message.id);
        if (message.ok === true) pending.resolve(message.data);
        else pending.reject(new Error(String(message.error?.code || "SFU_REQUEST_FAILED")));
        return;
      }
      void handleNotification(message);
    });

    ws.addEventListener("error", () => {
      clearTimeout(connectTimeout);
      reject(new Error("SFU_WEBSOCKET_ERROR"));
    }, { once: true });

    ws.addEventListener("close", (event) => {
      clearTimeout(connectTimeout);
      closePendingRequests("SFU_CONNECTION_CLOSED");
      if (!disconnectHandled) {
        disconnectHandled = true;
        setStatus("Desconectado de la región SFU");
        notifyParent("citemesh.status", {
          status: "disconnected",
          roomId,
          nodeId: selectedRegion?.nodeId,
          closeCode: event.code,
        });
      }
    });
  });
}

async function createTransports() {
  const sendInfo = await rpc("transport.create", { direction: "send" });
  sendTransport = device.createSendTransport(sendInfo);
  sendTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
    rpc("transport.connect", { transportId: sendTransport.id, dtlsParameters })
      .then(() => callback())
      .catch(errback);
  });
  sendTransport.on("produce", ({ kind, rtpParameters, appData }, callback, errback) => {
    rpc("producer.create", {
      transportId: sendTransport.id,
      kind,
      rtpParameters,
      appData: appData || {},
    }).then((result) => callback({ id: result.producerId })).catch(errback);
  });
  sendTransport.on("connectionstatechange", (state) => {
    if (state === "connected") setStatus("Transporte de envío conectado");
    if (state === "failed" || state === "closed") setStatus("El transporte de envío está " + state);
  });

  const recvInfo = await rpc("transport.create", { direction: "recv" });
  recvTransport = device.createRecvTransport(recvInfo);
  recvTransport.on("connect", ({ dtlsParameters }, callback, errback) => {
    rpc("transport.connect", { transportId: recvTransport.id, dtlsParameters })
      .then(() => callback())
      .catch(errback);
  });
  recvTransport.on("connectionstatechange", (state) => {
    if (state === "failed") setStatus("El transporte de recepción perdió la conexión");
  });
}

async function publishLocalMedia() {
  if (!sendTransport || !device) throw new Error("SEND_TRANSPORT_NOT_READY");
  localStream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: {
      width: { ideal: 1280, max: 1920 },
      height: { ideal: 720, max: 1080 },
      frameRate: { ideal: 30, max: 30 },
    },
  });
  const localCard = makeVideoCard("Este dispositivo", localStream, true);
  localMedia.replaceChildren(localCard.card);
  localVideoElement = localCard.video;

  for (const track of localStream.getTracks()) {
    if (track.kind === "audio") {
      const producer = await sendTransport.produce({
        track,
        appData: { source: "microphone" },
        codecOptions: { opusDtx: true, opusFec: true },
      });
      audioProducers.push(producer);
      producer.on("trackended", () => setStatus("La pista de micrófono terminó"));
    } else if (track.kind === "video") {
      const producer = await sendTransport.produce({
        track,
        appData: { source: "camera" },
        encodings: [
          { maxBitrate: 200_000, scaleResolutionDownBy: 4, maxFramerate: 12 },
          { maxBitrate: 650_000, scaleResolutionDownBy: 2, maxFramerate: 20 },
          { maxBitrate: 1_500_000, scaleResolutionDownBy: 1, maxFramerate: 30 },
        ],
        codecOptions: { videoGoogleStartBitrate: 1000 },
      });
      videoProducers.push(producer);
      producer.on("trackended", () => setStatus("La pista de cámara terminó"));
    }
  }

  cameraButton.disabled = false;
  micButton.disabled = false;
  joinButton.disabled = true;
  await loadExistingProducers();
  startStatsLoop();
  setStatus("Medios activos · CITEMESH adapta la capa según la red");
}

async function loadExistingProducers() {
  const result = await rpc("room.getProducers");
  for (const producer of result.producers || []) {
    await consumeRemoteProducer(producer);
  }
}

async function consumeRemoteProducer(info) {
  if (!info || typeof info.producerId !== "string" || consumingProducerIds.has(info.producerId) ||
      consumersByProducerId.has(info.producerId) || !recvTransport || !device) return;
  consumingProducerIds.add(info.producerId);
  try {
    const options = await rpc("producer.consume", {
      transportId: recvTransport.id,
      producerId: info.producerId,
      rtpCapabilities: device.recvRtpCapabilities,
    });
    const consumer = await recvTransport.consume({
      id: options.id,
      producerId: options.producerId,
      kind: options.kind,
      rtpParameters: options.rtpParameters,
      appData: options.appData || {},
    });
    consumersByProducerId.set(info.producerId, { consumer, card: null, audio: null });
    await rpc("consumer.resume", { consumerId: consumer.id });

    const remoteStream = new MediaStream([consumer.track]);
    if (consumer.kind === "video") {
      const card = makeVideoCard("Participante · " + String(info.originRegion || "remoto"), remoteStream, false);
      card.card.dataset.producerId = info.producerId;
      remoteMedia.append(card.card);
      const record = consumersByProducerId.get(info.producerId);
      if (record) record.card = card.card;
    } else {
      const audio = document.createElement("audio");
      audio.autoplay = true;
      audio.controls = true;
      audio.srcObject = remoteStream;
      audio.style.width = "100%";
      audio.dataset.producerId = info.producerId;
      remoteMedia.append(audio);
      audio.play().catch(() => setStatus("Activa la reproducción de audio desde los controles del navegador"));
      const record = consumersByProducerId.get(info.producerId);
      if (record) record.audio = audio;
    }
    consumer.on("producerclose", () => removeRemoteProducer(info.producerId, "PRODUCER_CLOSED"));
    consumer.on("transportclose", () => removeRemoteProducer(info.producerId, "TRANSPORT_CLOSED"));
  } catch (error) {
    showError(error instanceof Error ? error.message : "REMOTE_CONSUME_FAILED", "No se pudo recibir una pista remota. El resto de la sala permanece activa.");
  } finally {
    consumingProducerIds.delete(info.producerId);
  }
}

function removeRemoteProducer(producerId, reason) {
  const record = consumersByProducerId.get(producerId);
  if (!record) return;
  try { record.consumer.close(); } catch { /* already closed */ }
  record.card?.remove();
  record.audio?.remove();
  consumersByProducerId.delete(producerId);
  notifyParent("citemesh.producer.closed", { roomId, producerId, reason });
}

async function handleNotification(message) {
  if (!message || typeof message.type !== "string") return;
  if (message.type === "producer.new") {
    await consumeRemoteProducer(message.data);
  } else if (message.type === "producer.closed") {
    if (typeof message.data?.producerId === "string") removeRemoteProducer(message.data.producerId, message.data.reason || "PRODUCER_CLOSED");
  } else if (message.type === "participant.joined") {
    notice.textContent = "Participantes conectados: " + String(message.data?.count ?? "—") + ".";
  } else if (message.type === "participant.left") {
    notice.textContent = "Participantes conectados: " + String(message.data?.count ?? "—") + ".";
  }
}

async function collectAndAdapt() {
  if (!sendTransport || ws?.readyState !== WebSocket.OPEN) return;
  try {
    const rawStats = await sendTransport.getStats();
    const stats = findCandidatePairRows(rawStats);
    const sample = summarizeCitemeshRtcStats({
      stats,
      previous: lastStatsBytes,
      sampledAtMs: Date.now(),
    });
    lastStatsBytes = { sampledAtMs: sample.sampledAtMs, outboundBytesSent: sample.outboundBytesSent };
    const plan = updateCitemeshAdaptivePolicy(sample, adaptiveState);
    adaptiveState = plan.state;

    if (plan.changed || lastAppliedLayer === null) {
      for (const producer of videoProducers) {
        if (typeof producer.setMaxSpatialLayer === "function") {
          try { await producer.setMaxSpatialLayer(plan.preferredSpatialLayer); } catch { /* browser/codec may expose fewer layers */ }
        }
      }
      lastAppliedLayer = plan.preferredSpatialLayer;
      emitQualityTierMessage(sample, plan);
    }
    updateMetrics(sample, plan.tier);
    await rpc("telemetry.report", {
      sample: {
        rttMs: sample.rttMs,
        jitterMs: sample.jitterMs,
        packetLossPct: sample.packetLossPct,
        availableOutgoingBitrateBps: sample.availableOutgoingBitrateBps,
        outgoingBitrateBps: sample.outgoingBitrateBps,
        videoFps: sample.videoFps,
        tier: plan.tier,
      },
    }, 5000);
    notifyParent("citemesh.metrics", {
      roomId,
      nodeId: selectedRegion?.nodeId,
      region: selectedRegion?.region,
      sample: {
        rttMs: sample.rttMs,
        jitterMs: sample.jitterMs,
        packetLossPct: sample.packetLossPct,
        availableOutgoingBitrateBps: sample.availableOutgoingBitrateBps,
        outgoingBitrateBps: sample.outgoingBitrateBps,
        videoFps: sample.videoFps,
        tier: plan.tier,
      },
    });
  } catch (error) {
    if (ws?.readyState === WebSocket.OPEN) {
      logClientWarning("NETWORK_STATS_UNAVAILABLE", error);
    }
  }
}

function emitQualityTierMessage(sample, plan) {
  notice.textContent = "Capa adaptativa: " + plan.tier + ". " + plan.reason.replaceAll("_", " ").toLowerCase() + ".";
  notifyParent("citemesh.quality", {
    roomId,
    nodeId: selectedRegion?.nodeId,
    tier: plan.tier,
    reason: plan.reason,
    preferredSpatialLayer: plan.preferredSpatialLayer,
    maxBitrateBps: plan.maxBitrateBps,
    sampledAtMs: sample.sampledAtMs,
  });
}

function logClientWarning(code, error) {
  notifyParent("citemesh.client-warning", {
    roomId,
    nodeId: selectedRegion?.nodeId,
    code,
  });
}

function startStatsLoop() {
  if (statsTimer) clearInterval(statsTimer);
  statsTimer = setInterval(() => { void collectAndAdapt(); }, 2000);
  void collectAndAdapt();
}

function stopStatsLoop() {
  if (statsTimer) clearInterval(statsTimer);
  statsTimer = null;
}

async function stopCall() {
  stopStatsLoop();
  for (const record of consumersByProducerId.values()) {
    try { record.consumer.close(); } catch { /* cleanup */ }
    record.card?.remove();
    record.audio?.remove();
  }
  consumersByProducerId.clear();
  consumingProducerIds.clear();
  for (const producer of [...videoProducers, ...audioProducers]) {
    try { producer.close(); } catch { /* cleanup */ }
  }
  videoProducers = [];
  audioProducers = [];
  for (const track of localStream?.getTracks() ?? []) {
    try { track.stop(); } catch { /* cleanup */ }
  }
  localStream = null;
  localMedia.replaceChildren();
  remoteMedia.replaceChildren();
  try { await rpc("room.leave", {} , 2000); } catch { /* connection may already be down */ }
  try { ws?.close(1000, "user left"); } catch { /* cleanup */ }
  ws = null;
  sendTransport = null;
  recvTransport = null;
  device = null;
  localVideoElement = null;
  lastAppliedLayer = null;
  lastStatsBytes = null;
  joinButton.disabled = true;
  cameraButton.disabled = true;
  micButton.disabled = true;
  leaveButton.disabled = true;
  setStatus("Saliste de la sala");
  notifyParent("citemesh.status", { status: "left", roomId, nodeId: selectedRegion?.nodeId });
}

joinButton.addEventListener("click", async () => {
  clearError();
  joinButton.disabled = true;
  try {
    if (!ws || ws.readyState !== WebSocket.OPEN || !device) throw new Error("SFU_NOT_READY");
    setStatus("Solicitando cámara y micrófono");
    await createTransports();
    await publishLocalMedia();
    notifyParent("citemesh.status", { status: "media-active", roomId, nodeId: selectedRegion?.nodeId });
  } catch (error) {
    const code = error instanceof Error ? error.message : "MEDIA_START_FAILED";
    showError(code, code === "NotAllowedError"
      ? "El navegador no concedió permiso para cámara/micrófono."
      : "No se pudo activar el medio. Comprueba permisos, conectividad UDP/TCP y configuración del SFU.");
    setStatus("No se pudieron activar los medios");
    joinButton.disabled = false;
  }
});

cameraButton.addEventListener("click", () => {
  const track = localStream?.getVideoTracks()[0];
  if (!track) return;
  cameraEnabled = !cameraEnabled;
  track.enabled = cameraEnabled;
  cameraButton.textContent = cameraEnabled ? "Apagar cámara" : "Activar cámara";
});

micButton.addEventListener("click", () => {
  const track = localStream?.getAudioTracks()[0];
  if (!track) return;
  microphoneEnabled = !microphoneEnabled;
  track.enabled = microphoneEnabled;
  micButton.textContent = microphoneEnabled ? "Silenciar micrófono" : "Activar micrófono";
});

leaveButton.addEventListener("click", () => { void stopCall(); });

window.addEventListener("message", async (event) => {
  if (event.source !== window.parent || !trustedParentOrigins.includes(event.origin)) return;
  if (event.data?.type !== "citemesh.init" || initialized) return;
  const data = event.data;
  if (typeof data.token !== "string" || data.token.length > 8192 ||
      typeof data.roomId !== "string" || !/^[0-9a-f-]{36}$/iu.test(data.roomId) ||
      !data.region || typeof data.region !== "object" ||
      typeof data.region.wsUrl !== "string" ||
      typeof data.region.region !== "string" ||
      typeof data.region.nodeId !== "string" ||
      typeof data.region.measuredRttMs !== "number") {
    showError("CITEMESH_INIT_INVALID", "TAMV envió datos de inicialización no válidos.");
    return;
  }
  let wsUrl;
  try { wsUrl = new URL(data.region.wsUrl); } catch {
    showError("CITEMESH_SFU_URL_INVALID", "La URL regional no es válida.");
    return;
  }
  const expectedSocketProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  if (wsUrl.protocol !== expectedSocketProtocol || wsUrl.host !== window.location.host ||
      wsUrl.pathname !== "/ws" || wsUrl.search || wsUrl.hash) {
    showError("CITEMESH_SFU_ORIGIN_MISMATCH", "La señalización debe pertenecer al origen regional que sirve esta interfaz.");
    return;
  }
  initialized = true;
  acceptedParentOrigin = event.origin;
  roomId = data.roomId;
  selectedRegion = data.region;
  regionLabel.textContent = "Región " + selectedRegion.region + " · nodo " + selectedRegion.nodeId;
  setStatus("Validando token temporal y conectando al SFU");
  notifyParent("citemesh.status", { status: "connecting", roomId, nodeId: selectedRegion.nodeId, region: selectedRegion.region });
  try {
    await connectToSfu(data.token, roomId, selectedRegion);
  } catch (error) {
    const code = error instanceof Error ? error.message : "SFU_CONNECT_FAILED";
    showError(code, "No se pudo conectar con el nodo CITEMESH seleccionado. Prueba de nuevo o selecciona otra región.");
    setStatus("Error de conexión");
    notifyParent("citemesh.status", { status: "error", roomId, nodeId: selectedRegion.nodeId, code });
    initialized = false;
  }
});

window.addEventListener("pagehide", () => {
  stopStatsLoop();
  try { ws?.close(1001, "page hide"); } catch { /* page shutdown */ }
});

readyMessage();
