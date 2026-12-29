#!/usr/bin/env node
// Verifica sin confiar en el nodo: descarga las entradas de un validador MSR 0.3 (BFT) y
// comprueba enlaces, hashes y certificados contra un génesis de confianza.
//   node scripts/msr-bft-verify.mjs --url http://host:8787 --genesis genesis.json --chain <hash>
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { BftVerifyError, verifyBftChain } from "../lib/msr/bft-light-client.ts";

const { values } = parseArgs({ options: {
  url: { type: "string" }, genesis: { type: "string" }, chain: { type: "string" },
} });
if (!values.url || !values.genesis || !values.chain) {
  console.error("uso: --url <validador> --genesis <genesis.json> --chain <hash de génesis de confianza>");
  process.exit(2);
}
const genesis = JSON.parse(readFileSync(values.genesis, "utf8"));
const base = values.url.replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) { console.error("solo http/https"); process.exit(2); }
const entries = [];
for (;;) {
  const res = await fetch(`${base}/bft/entries?after=${entries.length}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) { console.error(`HTTP ${res.status}`); process.exit(1); }
  const { entries: batch } = await res.json();
  if (!batch.length) break;
  entries.push(...batch);
}
try {
  console.log(JSON.stringify({ ok: true, ...verifyBftChain(genesis, entries, values.chain) }, null, 2));
} catch (error) {
  console.log(JSON.stringify({ ok: false, code: error instanceof BftVerifyError ? error.code : "ERROR",
    detail: String(error.message) }, null, 2));
  process.exit(1);
}
