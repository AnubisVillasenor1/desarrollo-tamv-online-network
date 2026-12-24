/**
 * Adaptador real TOIP → BookPI.
 *
 * Usa el registro BookPI append-only ya existente del repositorio
 * (`lib/isabella/cognitive/bookpi-evidence-registry.ts` + store PostgreSQL,
 * migración 0065). Cada registro TOIP aceptado queda como evidencia `toip:<hash>`
 * con su digest SHA-256. Si el almacén BookPI no está disponible, el adaptador
 * lo informa como `unavailable`; no simula persistencia.
 */
import type { Pool } from "pg";

import { BookpiEvidenceRegistry } from "../../isabella/cognitive/bookpi-evidence-registry.ts";
import { PostgresBookpiEvidenceStore } from "../../isabella/cognitive/bookpi-postgres-store.ts";
import type { ToipBookpiAdapter, ToipBookpiEvent, ToipBookpiStatus } from "./types.ts";

const SHA256_HEX = /^[a-f0-9]{64}$/u;

export class PostgresBookpiToipAdapter implements ToipBookpiAdapter {
  private readonly registry: BookpiEvidenceRegistry;

  constructor(pool: Pool) {
    this.registry = new BookpiEvidenceRegistry(new PostgresBookpiEvidenceStore(pool));
  }

  async recordEvent(event: ToipBookpiEvent): Promise<ToipBookpiStatus> {
    if (!SHA256_HEX.test(event.record_hash)) return "unavailable";
    try {
      const result = await this.registry.register({
        id: `toip:${event.record_hash}`,
        kind: event.type === "DOCUMENT" ? "document" : "other",
        source: "tamv:toip",
        title: `TOIP ${event.type} ${event.record_id}`.slice(0, 500),
        contentSha256: event.record_hash,
        createdAt: event.appended_at,
        metadata: {
          protocol: "toip-0.2",
          event: event.event,
          record_id: event.record_id,
          record_type: event.type,
          seq: event.seq,
          record_hash: event.record_hash,
        },
      });
      return result.ok ? "recorded" : "unavailable";
    } catch {
      return "unavailable";
    }
  }
}
