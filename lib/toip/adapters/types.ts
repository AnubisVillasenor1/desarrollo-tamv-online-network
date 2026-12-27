import type { ToipRecord } from "../records.ts";

export interface ToipBookpiEvent {
  event: "TOIP_RECORD_APPENDED";
  record_id: string;
  record_hash: string;
  type: string;
  seq: number;
  appended_at: string;
}

export type ToipBookpiStatus = "recorded" | "unavailable";

/** Adaptador hacia BookPI: recibe un evento por cada registro TOIP aceptado. */
export interface ToipBookpiAdapter {
  recordEvent(event: ToipBookpiEvent): Promise<ToipBookpiStatus>;
}

/** Adaptador de anclaje de puntos de control (MSR / diario append-only). */
export interface ToipAnchorAdapter {
  anchor(checkpoint: ToipRecord): Promise<Record<string, unknown>>;
}

export class NullBookpiAdapter implements ToipBookpiAdapter {
  async recordEvent(): Promise<ToipBookpiStatus> {
    return "unavailable";
  }
}

export class SimulatedAnchorAdapter implements ToipAnchorAdapter {
  private count = 0;
  async anchor(): Promise<Record<string, unknown>> {
    this.count += 1;
    return { anchored: true, simulated: true, ref: `sim-${this.count}` };
  }
}
