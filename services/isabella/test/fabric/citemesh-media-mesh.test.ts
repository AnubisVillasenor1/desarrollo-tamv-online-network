import { describe, expect, it } from "vitest";
import {
  chooseCitemeshSfuRegion,
  initialCitemeshAdaptiveState,
  rankCitemeshSfuRegions,
  summarizeCitemeshRtcStats,
  updateCitemeshAdaptivePolicy,
  type CitemeshSfuNode,
} from "../../src/fabric/citemesh-media-mesh";

const NOW = Date.parse("2026-12-17T18:00:00.000Z");
function node(overrides: Partial<CitemeshSfuNode> = {}): CitemeshSfuNode {
  return {
    nodeId: "sfu-us-east-1",
    region: "us-east-1",
    httpUrl: "https://sfu-us.example.test",
    wsUrl: "wss://sfu-us.example.test/ws",
    health: "healthy",
    lastHeartbeatAt: new Date(NOW - 2_000).toISOString(),
    activeRooms: 4,
    participants: 20,
    capacity: 100,
    p95ServerLatencyMs: 8,
    packetLossPct: 0.2,
    ...overrides,
  };
}
function probe(nodeId: string, rttMs: number, overrides: Record<string, unknown> = {}) {
  return { nodeId, rttMs, measuredAtMs: NOW - 500, ...overrides };
}
function sample(overrides: Partial<Parameters<typeof updateCitemeshAdaptivePolicy>[0]> = {}) {
  return {
    sampledAtMs: NOW,
    rttMs: 80,
    jitterMs: 7,
    packetLossPct: 0.5,
    availableOutgoingBitrateBps: 2_000_000,
    outgoingBitrateBps: 800_000,
    videoFps: 30,
    ...overrides,
  };
}

describe("CITEMESH media mesh region selection", () => {
  it("selects the healthy region with the best measured client path, weighted by load", () => {
    const nodes = [
      node({ nodeId: "sfu-west", region: "us-west-2", httpUrl: "https://west.example.test", wsUrl: "wss://west.example.test/ws", participants: 20 }),
      node({ nodeId: "sfu-east", region: "us-east-1", participants: 50 }),
    ];
    const selected = chooseCitemeshSfuRegion({
      nodes,
      probes: [probe("sfu-west", 55), probe("sfu-east", 70)],
      nowMs: NOW,
    });
    expect(selected?.node.nodeId).toBe("sfu-west");
    expect(selected?.measuredRttMs).toBe(55);
  });

  it("rejects nodes with stale heartbeat, failed probes, invalid URLs or unhealthy status", () => {
    const nodes = [
      node({ nodeId: "stale", lastHeartbeatAt: new Date(NOW - 90_000).toISOString() }),
      node({ nodeId: "down", health: "unhealthy" }),
      node({ nodeId: "http", httpUrl: "http://insecure.example.test" }),
    ];
    const ranked = rankCitemeshSfuRegions({
      nodes,
      probes: [probe("stale", 10), probe("down", 5), probe("http", 4), probe("failed", 3, { failed: true })],
      nowMs: NOW,
    });
    expect(ranked).toHaveLength(0);
  });

  it("uses measured RTT and load/packet-loss penalties rather than a hard-coded country map", () => {
    const nodes = [
      node({ nodeId: "fast-full", participants: 95, capacity: 100, packetLossPct: 4 }),
      node({ nodeId: "nearby-empty", region: "mx-central", nodeId: "nearby-empty", httpUrl: "https://mx.example.test", wsUrl: "wss://mx.example.test/ws", participants: 10, capacity: 100, packetLossPct: 0.1 }),
    ];
    const selected = chooseCitemeshSfuRegion({
      nodes,
      probes: [probe("fast-full", 40), probe("nearby-empty", 50)],
      nowMs: NOW,
    });
    expect(selected?.node.nodeId).toBe("nearby-empty");
  });
});

describe("CITEMESH adaptive video policy", () => {
  it("drops to low layer immediately under severe congestion", () => {
    const result = updateCitemeshAdaptivePolicy(sample({
      rttMs: 520,
      jitterMs: 60,
      packetLossPct: 13,
      availableOutgoingBitrateBps: 120_000,
    }), { tier: "high", stableUpgradeSamples: 0, lastChangedAtMs: NOW - 5_000 });
    expect(result.tier).toBe("low");
    expect(result.maxBitrateBps).toBe(200_000);
    expect(result.maxFramerate).toBe(12);
    expect(result.changed).toBe(true);
  });

  it("requires three stable samples to upgrade from balanced to high", () => {
    let state = initialCitemeshAdaptiveState(NOW - 10_000);
    state = { ...state, tier: "balanced" };
    const first = updateCitemeshAdaptivePolicy(sample(), state);
    expect(first.tier).toBe("balanced");
    expect(first.state.stableUpgradeSamples).toBe(1);
    const second = updateCitemeshAdaptivePolicy(sample({ sampledAtMs: NOW + 1_000 }), first.state);
    expect(second.tier).toBe("balanced");
    const third = updateCitemeshAdaptivePolicy(sample({ sampledAtMs: NOW + 2_000 }), second.state);
    expect(third.tier).toBe("high");
    expect(third.maxBitrateBps).toBe(1_500_000);
  });

  it("holds the current tier if core network metrics are missing", () => {
    const result = updateCitemeshAdaptivePolicy(sample({ rttMs: null }), {
      tier: "low",
      stableUpgradeSamples: 2,
      lastChangedAtMs: NOW - 1_000,
    });
    expect(result.tier).toBe("low");
    expect(result.changed).toBe(false);
  });

  it("converts RTCStatsReport records into network metrics and actual bitrate", () => {
    const result = summarizeCitemeshRtcStats({
      sampledAtMs: NOW,
      previous: { sampledAtMs: NOW - 2_000, outboundBytesSent: 100_000 },
      stats: [
        { id: "pair", type: "candidate-pair", state: "succeeded", nominated: true, currentRoundTripTime: 0.085, availableOutgoingBitrate: 1_800_000 },
        { id: "in", type: "inbound-rtp", packetsLost: 2, packetsReceived: 998, jitter: 0.012 },
        { id: "out", type: "outbound-rtp", bytesSent: 250_000, framesSent: 120 },
      ],
    });
    expect(result.rttMs).toBe(85);
    expect(result.jitterMs).toBe(12);
    expect(result.packetLossPct).toBe(0.2);
    expect(result.availableOutgoingBitrateBps).toBe(1_800_000);
    expect(result.outgoingBitrateBps).toBe(600_000);
  });
});
