#!/usr/bin/env node
/**
 * ILWP — Isabella Latent Watermark Protocol CLI.
 *
 * Embeds an invisible zero-width watermark plus a signed receipt into a
 * document, or verifies an existing watermarked document. The signing key
 * stays in the operator environment and is never printed.
 *
 * Usage:
 *   node --experimental-strip-types scripts/isabella-watermark.mjs embed --text "..." --msr-tx-id MSR-TX-... [--out file]
 *   node --experimental-strip-types scripts/isabella-watermark.mjs verify --text "..." | --file path
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { buildWatermarkReceipt, embedWatermark, verifyDocumentWatermark } from "../lib/isabella/watermark.ts";

function parseArgs(args) {
  const result = { _: [] };
  for (let i = 0; i < args.length; i += 1) {
    const key = args[i];
    if (!key.startsWith("--")) {
      result._.push(key);
      continue;
    }
    const value = args[i + 1];
    if (value === undefined || value.startsWith("--")) {
      result[key.slice(2)] = true;
      continue;
    }
    result[key.slice(2)] = value;
    i += 1;
  }
  return result;
}

function readDocument(args) {
  if (typeof args.text === "string") return args.text;
  if (typeof args.file === "string") return readFileSync(args.file, "utf8");
  throw new Error("WATERMARK_DOCUMENT_REQUIRED");
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];
  if (command === "embed") {
    const privateKeyPem = process.env.ISABELLA_WATERMARK_SIGNING_PRIVATE_KEY_PEM?.replace(/\\n/g, "\n").trim();
    if (!privateKeyPem || privateKeyPem.length < 80) throw new Error("WATERMARK_SIGNING_KEY_NOT_CONFIGURED");
    const documentText = readDocument(args);
    const msrTxId = typeof args["msr-tx-id"] === "string" ? args["msr-tx-id"] : "";
    const receipt = buildWatermarkReceipt({ documentText, msrTxId }, privateKeyPem);
    const embedded = embedWatermark(documentText, receipt);
    if (typeof args.out === "string") {
      writeFileSync(args.out, embedded, "utf8");
      process.stdout.write(
        JSON.stringify({ embedded: true, out: args.out, docSha256: receipt.docSha256, msrTxId: receipt.msrTxId }) + "\n",
      );
    } else {
      process.stdout.write(embedded + "\n");
    }
    return;
  }
  if (command === "verify") {
    const publicKeyHex = (
      process.env.ISABELLA_WATERMARK_PUBLIC_KEY_HEX ??
      process.env.ISABELLA_ML_AIBOM_SIGNER_PUBLIC_KEY_HEX ??
      ""
    ).trim();
    if (!/^[a-f0-9]{64}$/.test(publicKeyHex)) throw new Error("WATERMARK_TRUST_KEY_NOT_CONFIGURED");
    const documentText = readDocument(args);
    const verification = verifyDocumentWatermark(documentText, publicKeyHex);
    process.stdout.write(JSON.stringify(verification, null, 2) + "\n");
    if (verification.verdict !== "AUTHENTIC") process.exitCode = 1;
    return;
  }
  throw new Error("WATERMARK_COMMAND_INVALID");
}

const invokedPath = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (invokedPath === import.meta.url) {
  try {
    main();
  } catch (error) {
    const message = error instanceof Error ? error.message : "WATERMARK_FAILED";
    process.stderr.write(
      JSON.stringify({
        component: "isabella-watermark",
        errorCode: message.toUpperCase().replace(/[^A-Z0-9_:-]/g, "_").slice(0, 128),
      }) + "\n",
    );
    process.exitCode = 1;
  }
}
