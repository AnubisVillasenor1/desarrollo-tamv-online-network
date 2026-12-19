/**
 * HeartbeatIntegration — federated liveness circuit breaker for Isabella ML.
 *
 * Tracks the last observed heartbeat per federation node and reports whether
 * the mesh is operational. A node older than 120 seconds is stale; an empty
 * registry is not operational (fail-closed). This class is in-memory and
 * deterministic: callers pass the clock so tests never depend on wall time.
 */

export interface HeartbeatRecord {
  nodeId: string;
  federationCode: string;
  lastSeenAt: number;
}

export interface CircuitBreakerStatus {
  operational: boolean;
  staleNodes: string[];
  freshNodes: string[];
  maxAgeSeconds: number;
}

export class HeartbeatIntegration {
  public static readonly MAX_HEARTBEAT_AGE_SECONDS = 120;
  private readonly heartbeats = new Map<string, HeartbeatRecord>();
  private readonly maxAgeSeconds: number;

  constructor(maxAgeSeconds = HeartbeatIntegration.MAX_HEARTBEAT_AGE_SECONDS) {
    if (!Number.isFinite(maxAgeSeconds) || maxAgeSeconds <= 0) throw new TypeError("HEARTBEAT_MAX_AGE_INVALID");
    this.maxAgeSeconds = maxAgeSeconds;
  }

  public recordHeartbeat(nodeId: string, federationCode: string, atMs = Date.now()): void {
    if (typeof nodeId !== "string" || nodeId.trim().length < 3 || nodeId.length > 128) {
      throw new TypeError("HEARTBEAT_NODE_ID_INVALID");
    }
    if (!/^F[1-7]$/.test(federationCode)) throw new TypeError("HEARTBEAT_FEDERATION_INVALID");
    if (!Number.isFinite(atMs)) throw new TypeError("HEARTBEAT_TIMESTAMP_INVALID");
    this.heartbeats.set(nodeId, { nodeId, federationCode, lastSeenAt: atMs });
  }

  public checkCircuitBreaker(nowMs = Date.now()): CircuitBreakerStatus {
    const staleNodes: string[] = [];
    const freshNodes: string[] = [];
    for (const [nodeId, record] of this.heartbeats.entries()) {
      const ageSeconds = (nowMs - record.lastSeenAt) / 1000;
      if (ageSeconds > this.maxAgeSeconds) staleNodes.push(nodeId);
      else freshNodes.push(nodeId);
    }
    return {
      operational: staleNodes.length === 0 && freshNodes.length > 0,
      staleNodes,
      freshNodes,
      maxAgeSeconds: this.maxAgeSeconds,
    };
  }

  public getHeartbeatAgeSeconds(nodeId: string, nowMs = Date.now()): number | null {
    const record = this.heartbeats.get(nodeId);
    if (!record) return null;
    return Math.max(0, (nowMs - record.lastSeenAt) / 1000);
  }

  public listNodes(): HeartbeatRecord[] {
    return [...this.heartbeats.values()].map((record) => ({ ...record }));
  }
}
