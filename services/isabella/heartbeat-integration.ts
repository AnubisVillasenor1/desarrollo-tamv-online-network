// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
import { randomBytes } from "node:crypto";
import type { KeyObject } from "node:crypto";
import type { FederationId } from "../../lib/isabella/failure-flow-map.ts";
import { signHeartbeat, type SignedHeartbeat } from "../../lib/isabella/heartbeat.ts";

export * from "../../lib/isabella/heartbeat.ts";

/**
 * Emisor de latidos firmados. Cada tick envía un sobre Ed25519 al endpoint
 * configurado con timeout y abort limpio al detenerse. No reintenta ni
 * garantiza entrega: si el control plane no recibe latidos durante 120 s,
 * la malla pasa a operational=false (fail-closed en el evaluador).
 */
export function startHeartbeatEmitter(opts: {
  federation: FederationId;
  nodeId: string;
  privateKey: KeyObject;
  endpoint: string;
  intervalMs?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): () => void {
  let seq = Date.now();
  let stopped = false;
  let inFlight: AbortController | null = null;
  const doFetch = opts.fetchImpl ?? fetch;
  const timeoutMs = Math.max(100, opts.timeoutMs ?? 10_000);

  const tick = async (): Promise<void> => {
    if (stopped || inFlight) return;
    seq += 1;
    const hb: SignedHeartbeat = signHeartbeat(
      {
        federation: opts.federation,
        nodeId: opts.nodeId,
        seq,
        timestamp: new Date().toISOString(),
        nonce: randomBytes(16).toString("hex"),
      },
      opts.privateKey,
    );
    const controller = new AbortController();
    inFlight = controller;
    const deadline = setTimeout(() => controller.abort(), timeoutMs);
    try {
      await doFetch(opts.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(hb),
        signal: controller.signal,
      });
    } catch {
      // Sin latido aceptado, el control plane conmuta a operational=false tras 120 s.
    } finally {
      clearTimeout(deadline);
      if (inFlight === controller) inFlight = null;
    }
  };
  void tick();
  const interval = Math.max(1_000, opts.intervalMs ?? 30_000);
  const timer = setInterval(() => void tick(), interval);
  return () => {
    stopped = true;
    clearInterval(timer);
    inFlight?.abort();
    inFlight = null;
  };
}
