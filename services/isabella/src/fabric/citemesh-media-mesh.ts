/**
 * CITEMESH Media Mesh — native region routing and adaptive video policy.
 *
 * Pure deterministic control-plane functions. They do not claim a region is
 * live unless the registry heartbeat and a client-side probe are both fresh.
 */

export type CitemeshSfuHealth = "healthy" | "degraded" | "unhealthy";
export type CitemeshQualityTier = "low" | "balanced" | "high";

export interface CitemeshSfuNode {
  readonly nodeId: string;
  readonly region: string;
  readonly httpUrl: string;
  readonly wsUrl: string;
  readonly health: CitemeshSfuHealth;
  readonly lastHeartbeatAt: string;
  readonly activeRooms: number;
  readonly participants: number;
  readonly capacity: number;
  readonly p95ServerLatencyMs?: number | null;
  readonly packetLossPct?: number | null;
}

export interface CitemeshRegionProbe {
  readonly nodeId: string;
  readonly rttMs: number | null;
  readonly failed?: boolean;
  readonly measuredAtMs: number;
}

export interface CitemeshRouteCandidate {
  readonly node: CitemeshSfuNode;
  readonly measuredRttMs: number;
  readonly score: number;
  readonly loadRatio: number;
  readonly degraded: boolean;
}

export interface CitemeshNetworkSample {
  readonly sampledAtMs: number;
  readonly rttMs: number | null;
  readonly jitterMs: number | null;
  readonly packetLossPct: number | null;
  readonly availableOutgoingBitrateBps: number | null;
  readonly outgoingBitrateBps: number | null;
  readonly videoFps: number | null;
}

export interface CitemeshAdaptiveState {
  readonly tier: CitemeshQualityTier;
  readonly stableUpgradeSamples: number;
  readonly lastChangedAtMs: number;
}

export interface CitemeshAdaptivePlan {
  readonly tier: CitemeshQualityTier;
  readonly preferredSpatialLayer: 0 | 1 | 2;
  readonly maxBitrateBps: number;
  readonly maxFramerate: number;
  readonly scaleResolutionDownBy: number;
  readonly reason: string;
  readonly changed: boolean;
  readonly state: CitemeshAdaptiveState;
}

const HEARTBEAT_FRESH_MS = 45_000;
const PROBE_FRESH_MS = 15_000;
const MAX_PROBE_RTT_MS = 2_000;

function finiteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function heartbeatAge(node: CitemeshSfuNode, nowMs: number): number {
  const time = Date.parse(node.lastHeartbeatAt);
  return Number.isFinite(time) ? Math.max(0, nowMs - time) : Number.POSITIVE_INFINITY;
}

function normalizeUrl(raw: string, protocol: "http:" | "https:" | "ws:" | "wss:"): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === protocol;
  } catch {
    return false;
  }
}

/**
 * Ranks region SFUs from the caller's measured RTT plus server-side load.
 * A stale heartbeat, failed probe, unhealthy node, or invalid URL fails closed.
 */
export function rankCitemeshSfuRegions(input: {
  readonly nodes: readonly CitemeshSfuNode[];
  readonly probes: readonly CitemeshRegionProbe[];
  readonly nowMs?: number;
  readonly maxHeartbeatAgeMs?: number;
  readonly maxProbeAgeMs?: number;
}): readonly CitemeshRouteCandidate[] {
  const nowMs = input.nowMs ?? Date.now();
  const maxHeartbeatAgeMs = input.maxHeartbeatAgeMs ?? HEARTBEAT_FRESH_MS;
  const maxProbeAgeMs = input.maxProbeAgeMs ?? PROBE_FRESH_MS;
  const probes = new Map<string, CitemeshRegionProbe>();
  for (const probe of input.probes) {
    const current = probes.get(probe.nodeId);
    if (!current || probe.measuredAtMs > current.measuredAtMs) probes.set(probe.nodeId, probe);
  }

  const ranked: CitemeshRouteCandidate[] = [];
  for (const node of input.nodes) {
    if (!node.nodeId || !node.region || node.health === "unhealthy") continue;
    if (heartbeatAge(node, nowMs) > maxHeartbeatAgeMs) continue;
    if (!normalizeUrl(node.httpUrl, "https:") || !normalizeUrl(node.wsUrl, "wss:")) continue;
    if (!Number.isFinite(node.capacity) || node.capacity < 1) continue;
    const probe = probes.get(node.nodeId);
    if (!probe || probe.failed || !finiteNonNegative(probe.rttMs)) continue;
    if (nowMs - probe.measuredAtMs < 0 || nowMs - probe.measuredAtMs > maxProbeAgeMs) continue;
    if (probe.rttMs > MAX_PROBE_RTT_MS) continue;

    const rtt = clamp(probe.rttMs, 0, MAX_PROBE_RTT_MS);
    const loadRatio = clamp(node.participants / node.capacity, 0, 2);
    const serverP95 = finiteNonNegative(node.p95ServerLatencyMs) ? node.p95ServerLatencyMs : 0;
    const packetLoss = finiteNonNegative(node.packetLossPct) ? clamp(node.packetLossPct, 0, 100) : 0;
    const healthPenalty = node.health === "degraded" ? 80 : 0;
    // Client RTT dominates; load and quality matter only when regions are close.
    const score = rtt + loadRatio * 90 + serverP95 * 0.15 + packetLoss * 12 + healthPenalty;
    ranked.push({
      node,
      measuredRttMs: Math.round(rtt * 10) / 10,
      score: Math.round(score * 10) / 10,
      loadRatio,
      degraded: node.health === "degraded" || packetLoss >= 3 || loadRatio >= 0.85,
    });
  }
  return ranked.sort((a, b) => a.score - b.score || a.node.nodeId.localeCompare(b.node.nodeId));
}

export function chooseCitemeshSfuRegion(input: Parameters<typeof rankCitemeshSfuRegions>[0]): CitemeshRouteCandidate | null {
  return rankCitemeshSfuRegions(input)[0] ?? null;
}

export function initialCitemeshAdaptiveState(nowMs = Date.now()): CitemeshAdaptiveState {
  return { tier: "balanced", stableUpgradeSamples: 0, lastChangedAtMs: nowMs };
}

function tierSettings(tier: CitemeshQualityTier): Omit<CitemeshAdaptivePlan, "reason" | "changed" | "state"> {
  switch (tier) {
    case "low":
      return {
        tier,
        preferredSpatialLayer: 0,
        maxBitrateBps: 200_000,
        maxFramerate: 12,
        scaleResolutionDownBy: 4,
      };
    case "high":
      return {
        tier,
        preferredSpatialLayer: 2,
        maxBitrateBps: 1_500_000,
        maxFramerate: 30,
        scaleResolutionDownBy: 1,
      };
    default:
      return {
        tier: "balanced",
        preferredSpatialLayer: 1,
        maxBitrateBps: 650_000,
        maxFramerate: 20,
        scaleResolutionDownBy: 2,
      };
  }
}

/**
 * Calculates a hysteretic adaptive-video plan. Downshifts are immediate;
 * upshifts require three consecutive samples satisfying the higher tier.
 * This avoids oscillating simulcast layers around a single threshold.
 */
export function updateCitemeshAdaptivePolicy(
  sample: CitemeshNetworkSample,
  previous: CitemeshAdaptiveState = initialCitemeshAdaptiveState(sample.sampledAtMs),
): CitemeshAdaptivePlan {
  const rtt = sample.rttMs;
  const jitter = sample.jitterMs;
  const loss = sample.packetLossPct;
  const available = sample.availableOutgoingBitrateBps;
  const hasCoreMetrics = finiteNonNegative(rtt) && finiteNonNegative(jitter) &&
    finiteNonNegative(loss) && finiteNonNegative(available);

  let desired: CitemeshQualityTier = "balanced";
  let reason = "NETWORK_METRICS_BALANCED";
  if (!hasCoreMetrics) {
    desired = previous.tier;
    reason = "INSUFFICIENT_NETWORK_METRICS_HOLD_CURRENT_TIER";
  } else if (
    loss >= 10 || rtt >= 450 || jitter >= 45 || available < 220_000
  ) {
    desired = "low";
    reason = "SEVERE_CONGESTION_DOWNGRADE";
  } else if (
    loss >= 4 || rtt >= 260 || jitter >= 28 || available < 650_000
  ) {
    desired = "balanced";
    reason = "NETWORK_CONGESTION_BALANCED_LAYER";
  } else if (
    loss <= 2 && rtt <= 160 && jitter <= 16 && available >= 1_200_000
  ) {
    desired = "high";
    reason = "NETWORK_HEADROOM_HIGH_LAYER";
  }

  let nextTier = previous.tier;
  let stableUpgradeSamples = 0;
  let changed = false;
  const isDowngrade =
    (previous.tier === "high" && desired !== "high") ||
    (previous.tier === "balanced" && desired === "low");

  if (isDowngrade) {
    nextTier = desired;
    stableUpgradeSamples = 0;
    changed = nextTier !== previous.tier;
  } else if (desired === previous.tier) {
    nextTier = previous.tier;
    stableUpgradeSamples = 0;
  } else if (desired === "low") {
    nextTier = "low";
    stableUpgradeSamples = 0;
    changed = nextTier !== previous.tier;
  } else {
    stableUpgradeSamples = previous.stableUpgradeSamples + 1;
    if (stableUpgradeSamples >= 3) {
      nextTier = desired;
      stableUpgradeSamples = 0;
      changed = nextTier !== previous.tier;
    }
  }

  const settings = tierSettings(nextTier);
  return {
    ...settings,
    reason,
    changed,
    state: {
      tier: nextTier,
      stableUpgradeSamples,
      lastChangedAtMs: changed ? sample.sampledAtMs : previous.lastChangedAtMs,
    },
  };
}

/** Parses WebRTC RTCStatsReport-like records without depending on browser globals. */
export function summarizeCitemeshRtcStats(input: {
  readonly stats: readonly Readonly<Record<string, unknown>>[];
  readonly previous?: { readonly sampledAtMs: number; readonly outboundBytesSent: number };
  readonly sampledAtMs?: number;
}): CitemeshNetworkSample & { readonly outboundBytesSent: number } {
  const sampledAtMs = input.sampledAtMs ?? Date.now();
  let selectedPair: Readonly<Record<string, unknown>> | undefined;
  let packetsLost = 0;
  let packetsReceived = 0;
  let remoteFractionLost: number | null = null;
  let maxJitterSeconds = 0;
  let remoteJitterSeconds = 0;
  let outboundBytesSent = 0;
  let outboundFrames = 0;
  let outboundFramesDuration = 0;
  let availableOutgoingBitrateBps: number | null = null;

  const statsById = new Map<string, Readonly<Record<string, unknown>>>();
  for (const stat of input.stats) {
    if (typeof stat.id === "string") statsById.set(stat.id, stat);
  }
  for (const stat of input.stats) {
    if (stat.type === "transport" && typeof stat.selectedCandidatePairId === "string") {
      selectedPair = statsById.get(stat.selectedCandidatePairId) ?? selectedPair;
    }
    if (
      stat.type === "candidate-pair" &&
      (stat.selected === true || (stat.nominated === true && stat.state === "succeeded"))
    ) {
      selectedPair = stat;
    }
    if (stat.type === "inbound-rtp" && stat.isRemote !== true) {
      if (finiteNonNegative(stat.packetsLost)) packetsLost += stat.packetsLost;
      if (finiteNonNegative(stat.packetsReceived)) packetsReceived += stat.packetsReceived;
      if (finiteNonNegative(stat.jitter)) maxJitterSeconds = Math.max(maxJitterSeconds, stat.jitter);
    }
    // On a send-only PeerConnection, packet-loss feedback is commonly reported
    // by remote-inbound-rtp; do not require local inbound packets to adapt uplink.
    if (stat.type === "remote-inbound-rtp") {
      if (finiteNonNegative(stat.fractionLost)) {
        remoteFractionLost = Math.max(remoteFractionLost ?? 0, clamp(stat.fractionLost, 0, 1));
      }
      if (finiteNonNegative(stat.jitter)) remoteJitterSeconds = Math.max(remoteJitterSeconds, stat.jitter);
    }
    if (stat.type === "outbound-rtp" && stat.isRemote !== true) {
      if (finiteNonNegative(stat.bytesSent)) outboundBytesSent += stat.bytesSent;
      if (finiteNonNegative(stat.framesSent)) outboundFrames += stat.framesSent;
      if (finiteNonNegative(stat.framesPerSecond)) outboundFramesDuration = Math.max(outboundFramesDuration, stat.framesPerSecond);
    }
  }

  if (selectedPair && finiteNonNegative(selectedPair.availableOutgoingBitrate)) {
    availableOutgoingBitrateBps = selectedPair.availableOutgoingBitrate;
  }

  const candidateRtt = selectedPair && finiteNonNegative(selectedPair.currentRoundTripTime)
    ? selectedPair.currentRoundTripTime * 1000
    : null;
  const packetsTotal = packetsLost + packetsReceived;
  const packetLossPct = packetsTotal > 0
    ? clamp((packetsLost / packetsTotal) * 100, 0, 100)
    : remoteFractionLost === null ? null : clamp(remoteFractionLost * 100, 0, 100);
  const previous = input.previous;
  let outgoingBitrateBps: number | null = null;
  if (
    previous &&
    sampledAtMs > previous.sampledAtMs &&
    outboundBytesSent >= previous.outboundBytesSent
  ) {
    outgoingBitrateBps = ((outboundBytesSent - previous.outboundBytesSent) * 8_000) /
      (sampledAtMs - previous.sampledAtMs);
  }

  return {
    sampledAtMs,
    rttMs: candidateRtt === null ? null : Math.round(candidateRtt * 10) / 10,
    jitterMs: Math.max(maxJitterSeconds, remoteJitterSeconds) > 0
      ? Math.round(Math.max(maxJitterSeconds, remoteJitterSeconds) * 1000 * 10) / 10
      : null,
    packetLossPct: packetLossPct === null ? null : Math.round(packetLossPct * 100) / 100,
    availableOutgoingBitrateBps: availableOutgoingBitrateBps === null ? null : Math.round(availableOutgoingBitrateBps),
    outgoingBitrateBps: outgoingBitrateBps === null ? null : Math.round(outgoingBitrateBps),
    videoFps: outboundFramesDuration > 0 ? outboundFramesDuration : (outboundFrames > 0 ? null : null),
    outboundBytesSent,
  };
}
