#!/usr/bin/env node
/**
 * Genera el archivo unificado y saneado de la exportación DeepSeek
 * (chat_session_index.json + chat_sessions/*.json).
 *
 * Uso:
 *   node tools/deepseek-archive/build-deepseek-archive.mjs --source <carpeta-export> --out data/archive/deepseek-2026-12-27
 *
 * No copia conversaciones completas ni datos personales: produce metadatos por
 * sesión, extractos saneados, catálogo de bloques de código y candidatos de
 * código (sin secretos ni patrones peligrosos) marcados como NO verificados.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const source = arg("--source");
const out = arg("--out");
if (!source || !out) {
  console.error("Uso: --source <carpeta-export> --out <carpeta-destino>");
  process.exit(1);
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const SECRET_OR_RISK = [
  ["aws-key", /AKIA[0-9A-Z]{16}/],
  ["pem-private-key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["openai-key", /sk-[A-Za-z0-9]{20,}/],
  ["github-token", /ghp_[A-Za-z0-9]{20,}/],
  ["slack-token", /xox[baprs]-[A-Za-z0-9-]+/],
  ["jwt", /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ["eval-call", /\beval\(/],
  ["dynamic-function", /new Function\(/],
  ["execsync", /execSync\(/],
  ["dangerous-html", new RegExp("dangerouslySet" + "InnerHTML|innerHTML\\s*=")],
  ["sql-destructive", /DROP\s+TABLE|TRUNCATE\s+TABLE|DELETE\s+FROM\s+\w+\s*;/],
  ["shell-rm", /rm\s+-rf/],
];
const FUNCTIONAL_LANGS = new Set(["python", "typescript", "tsx", "javascript", "jsx", "sql", "solidity", "rust"]);
const LANG_ALIASES = { py: "python", ts: "typescript", js: "javascript", sh: "bash", yml: "yaml" };

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const sanitize = (text) =>
  String(text ?? "")
    .replace(EMAIL, "[correo-redactado]")
    .replace(/\s+/g, " ")
    .trim();
const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function riskFlags(code) {
  return SECRET_OR_RISK.filter(([, re]) => re.test(code)).map(([name]) => name);
}

function extractCodeBlocks(content) {
  const blocks = [];
  const re = /```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g;
  let match;
  while ((match = re.exec(content)) !== null) {
    const rawLang = match[1].toLowerCase();
    blocks.push({ lang: LANG_ALIASES[rawLang] ?? rawLang, code: match[2] });
  }
  return blocks;
}

const indexPath = path.join(source, "chat_session_index.json");
const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
const sessions = [];
const catalog = [];
const candidates = [];
const seenBlocks = new Set();
let totalMessages = 0;
let totalBlocks = 0;
let totalCandidates = 0;

for (const entry of [...index].sort((a, b) => a.updated_at.localeCompare(b.updated_at) || a.id.localeCompare(b.id))) {
  const file = path.join(source, "chat_sessions", `${entry.id}.json`);
  if (!fs.existsSync(file)) continue;
  const session = JSON.parse(fs.readFileSync(file, "utf8"));
  const prompts = [];
  const headings = [];
  const languages = {};
  let responseBlocks = 0;
  let piiHits = 0;
  let assistantChars = 0;

  for (const message of session.messages ?? []) {
    for (const fragment of message.fragments ?? []) {
      if (fragment.type === "REQUEST" && typeof fragment.content === "string" && fragment.content.trim()) {
        if (prompts.length < 6) prompts.push({ at: message.inserted_at, excerpt: truncate(sanitize(fragment.content), 320) });
      }
      if (fragment.type !== "RESPONSE" || typeof fragment.content !== "string") continue;
      assistantChars += fragment.content.length;
      piiHits += (fragment.content.match(EMAIL) ?? []).length;
      for (const h of fragment.content.matchAll(/^#{1,3}\s+(.{3,120})$/gm)) {
        const clean = sanitize(h[1]);
        if (clean && !headings.includes(clean) && headings.length < 16) headings.push(clean);
      }
      for (const block of extractCodeBlocks(fragment.content)) {
        responseBlocks += 1;
        totalBlocks += 1;
        languages[block.lang || "(sin-lenguaje)"] = (languages[block.lang || "(sin-lenguaje)"] ?? 0) + 1;
        const digest = sha256(block.code);
        if (seenBlocks.has(digest)) continue;
        seenBlocks.add(digest);
        const lines = block.code.split("\n").length;
        const flags = riskFlags(block.code);
        const hasEmail = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(block.code);
        const isCandidate =
          FUNCTIONAL_LANGS.has(block.lang) && lines >= 15 && flags.length === 0 && !hasEmail;
        const record = {
          schema: "tamv.deepseek-archive.code-block.v1",
          block_id: digest.slice(0, 16),
          sha256: digest,
          session_id: session.id,
          session_title: sanitize(session.title),
          message_id: message.id,
          lang: block.lang || "text",
          lines,
          bytes: Buffer.byteLength(block.code, "utf8"),
          risk_flags: flags,
          status: isCandidate ? "candidate-unverified" : "hold",
        };
        catalog.push(record);
        if (isCandidate) {
          candidates.push({ ...record, content: block.code });
          totalCandidates += 1;
        }
      }
    }
  }

  totalMessages += (session.messages ?? []).length;
  sessions.push({
    id: session.id,
    title: sanitize(session.title),
    pinned: Boolean(session.pinned),
    inserted_at: session.inserted_at,
    updated_at: session.updated_at,
    messages: (session.messages ?? []).length,
    assistant_chars: assistantChars,
    response_code_blocks: responseBlocks,
    languages,
    pii_email_hits: piiHits,
    prompts,
    headings,
  });
}

fs.mkdirSync(out, { recursive: true });
const write = (name, content) => {
  const target = path.join(out, name);
  fs.writeFileSync(target, content, "utf8");
  return { name, bytes: Buffer.byteLength(content, "utf8"), sha256: sha256(content) };
};

const indexDoc = {
  schema: "tamv.deepseek-archive.sessions.v1",
  source: "Exportación DeepSeek del titular (manifest export_format_version 3)",
  generated_at: new Date().toISOString(),
  counts: {
    sessions: sessions.length,
    messages: totalMessages,
    unique_code_blocks: catalog.length,
    candidate_code_blocks: candidates.length,
    held_code_blocks: catalog.length - candidates.length,
  },
  notes: [
    "Extractos saneados: correos redactados y texto normalizado; no se copian conversaciones completas.",
    "Los candidatos de código se archivan como NO verificados y fuera del runtime; no se ejecutan ni se importan.",
    "Los bloques con secretos, HTML peligroso, eval o SQL destructivo quedan en estado hold y sin contenido.",
  ],
  sessions,
};
const files = [
  write("sessions.index.json", `${JSON.stringify(indexDoc, null, 2)}\n`),
  write("code-catalog.jsonl", `${catalog.map((r) => JSON.stringify(r)).join("\n")}\n`),
  write("code-candidates.jsonl", `${candidates.map((r) => JSON.stringify(r)).join("\n")}\n`),
];

const yearGroups = new Map();
for (const s of sessions) {
  const year = (s.updated_at || "").slice(0, 4) || "desconocido";
  if (!yearGroups.has(year)) yearGroups.set(year, []);
  yearGroups.get(year).push(s);
}
const digestLines = [
  "# Archivo DeepSeek saneado — índice legible",
  "",
  `Sesiones: ${sessions.length} · Mensajes: ${totalMessages} · Bloques únicos: ${catalog.length} · Candidatos: ${candidates.length}`,
  "",
  "Generado por `tools/deepseek-archive/build-deepseek-archive.mjs`. Contenido completo por sesión en `sessions.index.json`.",
  "",
];
for (const year of [...yearGroups.keys()].sort()) {
  digestLines.push(`## ${year}`, "");
  for (const s of yearGroups.get(year)) {
    digestLines.push(`- **${s.title}** (${s.updated_at.slice(0, 10)}, ${s.messages} mensajes, ${s.response_code_blocks} bloques)`);
    if (s.prompts[0]) digestLines.push(`  - Inicio: ${truncate(s.prompts[0].excerpt, 220)}`);
  }
  digestLines.push("");
}
files.push(write("sessions.digest.md", `${digestLines.join("\n")}\n`));

const manifest = {
  schema: "tamv.deepseek-archive.manifest.v1",
  generated_at: new Date().toISOString(),
  source_export: "deepseek_data-2026-12-27",
  counts: indexDoc.counts,
  languages: catalog.reduce((acc, r) => {
    acc[r.lang] = (acc[r.lang] ?? 0) + 1;
    return acc;
  }, {}),
  files,
};
write("manifest.json", `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Archivo DeepSeek generado en ${out}: ${sessions.length} sesiones, ${catalog.length} bloques, ${candidates.length} candidatos.`);
