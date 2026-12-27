/**
 * Entrena y verifica el modelo de lenguaje propio de Isabella.
 *
 *   node --experimental-strip-types scripts/train-isabella-lm.mjs          regenera el artefacto
 *   node --experimental-strip-types scripts/train-isabella-lm.mjs --check  falla si hay deriva
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { trainLocalLm } from "../lib/isabella/lm/char-lm.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const corpusPath = resolve(root, "data/isabella/corpus.json");
const modelPath = resolve(root, "data/isabella/lm/model.json");

export function buildLocalLmArtifact() {
  const corpus = JSON.parse(readFileSync(corpusPath, "utf8"));
  const documents = Array.isArray(corpus.documents) ? corpus.documents : [];
  const model = trainLocalLm(documents, { maxChars: 3_000_000 });
  const serialized = JSON.stringify(model);
  return { serialized: serialized + "\n", digest: createHash("sha256").update(serialized).digest("hex"), model };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { serialized, digest, model } = buildLocalLmArtifact();
  if (process.argv.includes("--check")) {
    if (!existsSync(modelPath)) {
      console.error("Falta data/isabella/lm/model.json: ejecuta pnpm isabella:lm:build.");
      process.exit(1);
    }
    const current = readFileSync(modelPath, "utf8");
    if (current !== serialized) {
      console.error("El modelo local de Isabella no coincide con el corpus; ejecuta pnpm isabella:lm:build.");
      process.exit(1);
    }
  } else {
    mkdirSync(dirname(modelPath), { recursive: true });
    writeFileSync(modelPath, serialized);
  }
  console.log(JSON.stringify({ digest, documents: model.documentCount, chars: model.trainingChars, vocab: model.vocab.length }));
}
