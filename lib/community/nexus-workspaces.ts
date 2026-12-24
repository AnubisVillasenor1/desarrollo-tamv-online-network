import { createHash } from "node:crypto";
import { NEXUS_MODULES } from "./nexus-fusion.ts";

/**
 * Workspaces locales para módulos Nexus declarados (nextgen, cosmic,
 * ink, papercraft, design): lógica real de borrador validable sin
 * fingir presencia multiusuario, pagos ni reservas. Cada borrador
 * lleva huella SHA-256 canónica y su pendiente honesto heredado.
 */
export const NEXUS_DECLARED_IDS = NEXUS_MODULES.filter((m) => m.state === "declarado").map((m) => m.id);

export interface NexusDraftInput { moduleId: string; title: string; items: string[]; ownerLabel: string }
export function buildNexusDraft(input: NexusDraftInput) {
  const module = NEXUS_MODULES.find((m) => m.id === input.moduleId);
  const errors: string[] = [];
  if (!module) errors.push(`módulo Nexus desconocido: ${input.moduleId}`);
  if (!input.title.trim()) errors.push("title requerido");
  if (!input.items.length || input.items.some((i) => !i.trim())) errors.push("items no vacíos requeridos");
  if (!input.ownerLabel.trim()) errors.push("ownerLabel requerido");
  const canonical = JSON.stringify({
    moduleId: input.moduleId, title: input.title.trim(),
    items: input.items.map((i) => i.trim()), ownerLabel: input.ownerLabel.trim(),
  });
  return {
    valid: errors.length === 0, errors,
    draftId: `tamv-nexus-draft:${createHash("sha256").update(canonical).digest("hex").slice(0, 24)}`,
    moduleState: module?.state ?? null,
    pending: module?.pending ?? null,
    limits: "Borrador local validable; no es presencia multiusuario, reserva, pago ni publicación.",
  };
}

/** Cosmic Core local: historial de versiones con cadena de hashes verificable. */
export interface VersionEntry { label: string; hash: string; prevHash: string }
export function appendVersion(history: VersionEntry[], label: string, content: string): VersionEntry[] {
  const prevHash = history.length ? history[history.length - 1].hash : "genesis";
  const hash = createHash("sha256").update(JSON.stringify({ label, content, prevHash })).digest("hex");
  return [...history, { label, hash, prevHash }];
}
export function verifyVersionHistory(history: VersionEntry[], contents: string[]): boolean {
  if (history.length !== contents.length) return false;
  let prevHash = "genesis";
  for (let i = 0; i < history.length; i += 1) {
    const expected = createHash("sha256")
      .update(JSON.stringify({ label: history[i].label, content: contents[i], prevHash })).digest("hex");
    if (history[i].prevHash !== prevHash || history[i].hash !== expected) return false;
    prevHash = history[i].hash;
  }
  return true;
}
