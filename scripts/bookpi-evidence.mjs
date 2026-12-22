#!/usr/bin/env node
/**
 * BookPI evidence graph CLI (file store).
 * Usage:
 *   node scripts/bookpi-evidence.mjs verify
 *   node scripts/bookpi-evidence.mjs append --kind decision --ref BPI-1 --title "..." --status declared [--actor ...]
 */
import path from "node:path";
import { JsonlEvidenceGraphStore, EVIDENCE_NODE_KINDS, EVIDENCE_STATUSES } from "../lib/evidence/graph.ts";

function arg(name) { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : null; }
const cmd = process.argv[2];
const file = process.env.TAMV_EVIDENCE_GRAPH_FILE?.trim() || "./data/security/evidence-graph.jsonl";
const store = new JsonlEvidenceGraphStore(path.resolve(file));

if (cmd === "verify") {
  const r = store.verify();
  console.log(JSON.stringify(r));
  process.exit(r.ok ? 0 : 1);
}
if (cmd === "append") {
  const input = {
    kind: arg("--kind"),
    ref: arg("--ref"),
    title: arg("--title"),
    status: arg("--status"),
    actor: arg("--actor") || undefined,
  };
  if (!EVIDENCE_NODE_KINDS.includes(input.kind) || !EVIDENCE_STATUSES.includes(input.status)) {
    console.error("Invalid kind/status");
    process.exit(1);
  }
  const rec = store.append(input);
  console.log(JSON.stringify({ ok: true, id: rec.id, hash: rec.hash, prevHash: rec.prevHash, sealed: Boolean(rec.integrity?.signature) }));
  process.exit(0);
}
console.error("Usage: verify | append --kind --ref --title --status [--actor]");
process.exit(1);
