/**
 * Adaptador de anclaje TOIP → diario append-only.
 *
 * El diario durable es la tabla `public.toip_checkpoints` (migración 0066),
 * escrita por `ToipService.checkpoint(anchor=true)` a través de `putCheckpoint`.
 * El recibo declara exactamente qué hace: un anclaje local en PostgreSQL
 * append-only, no un sello de tiempo externo ni una transacción on-chain.
 */
import { canonicalBytes } from "../canonical.ts";
import { sha256Hex } from "../crypto.ts";
import type { ToipRecord } from "../records.ts";
import type { ToipAnchorAdapter } from "./types.ts";

export class PostgresJournalAnchorAdapter implements ToipAnchorAdapter {
  async anchor(checkpoint: ToipRecord): Promise<Record<string, unknown>> {
    const payload = checkpoint.payload as { tree_size?: unknown; root_hash?: unknown };
    const treeSize = typeof payload.tree_size === "number" ? payload.tree_size : 0;
    const rootHash = typeof payload.root_hash === "string" ? payload.root_hash : "";
    const checkpointSha = sha256Hex(canonicalBytes(checkpoint.payload));
    return {
      anchored: true,
      simulated: false,
      method: "postgres-append-only-anchor-journal",
      checkpoint_sha256: checkpointSha,
      tree_size: treeSize,
      root_hash: rootHash,
      ref: `toip-cp-${treeSize}-${checkpointSha.slice(0, 12)}`,
      external_timestamp: false,
    };
  }
}
