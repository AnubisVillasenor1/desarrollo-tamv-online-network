#!/usr/bin/env node
// Builds the unified encyclopedia document from the canonical chapter files.
// Sources of truth: docs/encyclopedia/evidence/chapter-registry.json and the chapter files it lists.
// Run: node --experimental-strip-types scripts/encyclopedia/build-unified-document.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const dir = resolve(fileURLToPath(new URL("../..", import.meta.url)), "docs/encyclopedia");
const reg = JSON.parse(readFileSync(resolve(dir, "evidence/chapter-registry.json"), "utf8"));
const parts = reg.canonical.map((c) => readFileSync(resolve(dir, c.file), "utf8").trim() + "\n");
const toc = reg.canonical.map((c) => `- [${c.number}. ${c.title}](#${c.number})`).join("\n");
const doc =
  "# Enciclopedia TAMV Online Network · Documento unificado\n\n" +
  "> Documento generado automáticamente a partir de los capítulos canónicos de `docs/encyclopedia/`. No editar a mano: edite el capítulo fuente y regenere. " +
  `Capítulos: ${reg.canonicalCount} (00 a ${String(reg.canonicalCount - 1).padStart(2, "0")}).\n\n## Índice\n\n${toc}\n\n---\n\n` +
  parts.join("\n\n---\n\n");
writeFileSync(resolve(dir, "ENCICLOPEDIA-TAMV-DOCUMENTO-UNIFICADO.md"), doc);
console.log("chapters", parts.length, "bytes", doc.length);
