#!/usr/bin/env node
/**
 * Valida coherencia del catálogo multimedia sin hacer peticiones de red.
 * Distingue activos publicados de espacios pendientes; no inventa recursos.
 * Uso: node scripts/check-media-registry.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function auditMediaRegistry(source, root = process.cwd()) {
  const errors = [];
  const assetMatch = source.match(/const publishedAssets:[\\s\\S]*?= \\{([\\s\\S]*?)^\\}\\n\\nconst areaLabels/mu);
  const slotsMatch = source.match(/const slots: MediaSlot\\[\\] = \\[([\\s\\S]*?)^\\]\\n/mu);
  if (!assetMatch) throw new Error("No se pudo analizar el registro publishedAssets.");
  if (!slotsMatch) throw new Error("No se pudo analizar el inventario slots.");

  const slots = [];
  for (const match of slotsMatch[1].matchAll(/\\{\\s*id:\\s*"([^"]+)"\\s*,\\s*kind:\\s*"(image|video|audio)"[^}]*\\}/gu)) {
    slots.push({ id: match[1], kind: match[2] });
  }
  const assets = [];
  const assetPattern = /^\\s*"([^"]+)":\\s*\\{([\\s\\S]*?)^\\s*\\},?\\s*$/gmu;
  for (const match of assetMatch[1].matchAll(assetPattern)) {
    const block = match[2];
    const kind = block.match(/^\\s*kind:\\s*"(image|video|audio)"/mu)?.[1];
    const src = block.match(/^\\s*src:\\s*"([^"]+)"/mu)?.[1];
    const audioSrc = block.match(/^\\s*audioSrc:\\s*"([^"]+)"/mu)?.[1];
    const embedUrl = block.match(/^\\s*embedUrl:\\s*"([^"]+)"/mu)?.[1];
    const sourceUrl = block.match(/^\\s*sourceUrl:\\s*"([^"]+)"/mu)?.[1];
    assets.push({ id: match[1], kind, src, audioSrc, embedUrl, sourceUrl });
  }

  const slotIds = new Set();
  for (const slot of slots) {
    if (slotIds.has(slot.id)) errors.push("ID de espacio duplicado: " + slot.id);
    slotIds.add(slot.id);
  }
  const assetIds = new Set();
  for (const asset of assets) {
    if (assetIds.has(asset.id)) errors.push("ID de activo duplicado: " + asset.id);
    assetIds.add(asset.id);
    const slot = slots.find((candidate) => candidate.id === asset.id);
    if (!slot) errors.push("Activo sin espacio registrado: " + asset.id);
    else if (slot.kind !== asset.kind) errors.push("Tipo incompatible en " + asset.id + ": espacio=" + slot.kind + ", activo=" + asset.kind);
    if (!asset.kind) errors.push("Falta kind en activo: " + asset.id);
    if (!asset.sourceUrl) errors.push("Falta sourceUrl verificable en activo: " + asset.id);
    else {
      try {
        const url = new URL(asset.sourceUrl);
        if (url.protocol !== "https:") errors.push("La fuente debe usar HTTPS: " + asset.id);
      } catch {
        errors.push("sourceUrl no es URL válida: " + asset.id);
      }
    }
    if (asset.src?.startsWith("/")) {
      const diskPath = resolve(root, "public", asset.src.slice(1));
      if (!existsSync(diskPath)) errors.push("Falta el archivo local " + asset.src + " (" + asset.id + ")");
    }
    if (asset.src && /^https?:/u.test(asset.src)) {
      try {
        if (new URL(asset.src).protocol !== "https:") errors.push("El activo remoto debe usar HTTPS: " + asset.id);
      } catch {
        errors.push("src remoto no es URL válida: " + asset.id);
      }
    }
    if (asset.kind === "audio" && !asset.audioSrc) {
      // Valid state: audio slot intentionally remains pending until an authorized episode exists.
    }
    if (asset.kind === "video" && !asset.embedUrl) {
      // Valid state: an external video can be listed as a source without an embed.
    }
  }

  const published = slots.filter((slot) => assetIds.has(slot.id)).length;
  return {
    schema: "tamv-media-registry-audit/v1",
    slots: slots.length,
    published,
    pending: slots.length - published,
    byKind: Object.fromEntries(["image", "video", "audio"].map((kind) => [
      kind,
      {
        total: slots.filter((slot) => slot.kind === kind).length,
        published: slots.filter((slot) => slot.kind === kind && assetIds.has(slot.id)).length,
      },
    ])),
    errors,
    ok: errors.length === 0 && slots.length > 0,
  };
}

function main() {
  const source = readFileSync(resolve("components/tamv-section-media.tsx"), "utf8");
  const report = auditMediaRegistry(source);
  process.stdout.write(JSON.stringify(report, null, 2) + "\\n");
  if (!report.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
