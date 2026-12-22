#!/usr/bin/env node
/**
 * Índice local y determinista de símbolos para navegación y reutilización de código.
 * No ejecuta el código indexado, no lee archivos de secretos y no realiza llamadas de red.
 *
 * Uso:
 *   pnpm context:index
 *   pnpm context:index -- --query "bookpi hash"
 *   pnpm context:index:json
 */
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const EXCLUDED_DIRS = new Set([
  ".git", ".next", ".vercel", "node_modules", "coverage", "dist", "build",
  "target", ".turbo", ".cache", "vendor", "out",
]);
const SOURCE_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".rs", ".go",
  ".java", ".kt", ".kts", ".cs", ".c", ".h", ".cc", ".cpp", ".hpp",
  ".php", ".rb", ".swift", ".dart", ".vue", ".svelte",
]);
const MAX_FILE_BYTES = 512 * 1024;
const MAX_FILES = 20_000;
const MAX_SYMBOLS = 150_000;
const SECRET_NAME = /(^|\/)(?:\.env(?:\..*)?|.*(?:secret|credential|private[-_]?key|token[-_]?dump).*)$|\.(?:pem|key|p12|pfx|keystore)$/iu;

const DECLARATIONS = [
  { kind: "function", regex: /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "class", regex: /^\s*(?:export\s+)?(?:abstract\s+)?class\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "interface", regex: /^\s*(?:export\s+)?interface\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "type", regex: /^\s*(?:export\s+)?type\s+([\p{L}_$][\p{L}\p{N}_$]*)\s*[=<]/u },
  { kind: "enum", regex: /^\s*(?:export\s+)?(?:const\s+)?enum\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "const", regex: /^\s*(?:export\s+)?(?:const|let|var)\s+([\p{L}_$][\p{L}\p{N}_$]*)\s*(?::[^=]+)?=/u },
  { kind: "python-class", regex: /^\s*class\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "python-function", regex: /^\s*(?:async\s+)?def\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "rust-struct", regex: /^\s*(?:pub(?:\([^)]*\))?\s+)?struct\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "rust-trait", regex: /^\s*(?:pub(?:\([^)]*\))?\s+)?trait\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "rust-enum", regex: /^\s*(?:pub(?:\([^)]*\))?\s+)?enum\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "rust-fn", regex: /^\s*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "go-type", regex: /^\s*type\s+([\p{L}_$][\p{L}\p{N}_$]*)\s+(?:struct|interface)/u },
  { kind: "go-function", regex: /^\s*func\s+(?:\([^)]*\)\s*)?([\p{L}_$][\p{L}\p{N}_$]*)/u },
  { kind: "java-method", regex: /^\s*(?:(?:public|protected|private|static|final|synchronized|abstract|native|override|virtual|async|[\w$]+)\s+){1,10}[\w$<>?,.\[\]]+\s+([\p{L}_$][\p{L}\p{N}_$]*)\s*\(/u },
];

const TERM_GROUPS = [
  ["registro", "ledger", "bitacora", "libro"],
  ["firma", "signature", "sign", "ed25519"],
  ["cobro", "pago", "payment", "billing"],
  ["identidad", "identity", "did", "nvida"],
  ["memoria", "memory", "mnemos", "contexto"],
  ["gobernanza", "governance", "crown", "policy"],
  ["conocimiento", "knowledge", "grafo", "graph"],
  ["seguridad", "security", "secret", "credential"],
  ["evidencia", "evidence", "prueba", "test", "verificacion", "verify"],
  ["busqueda", "search", "consulta", "query"],
  ["modelo", "model", "inferencia", "inference"],
  ["ruta", "route", "endpoint", "api"],
];
const posix = (value) => value.split(sep).join("/");
const tokenize = (value) => value
  .replace(/([a-z\d])([A-Z])/gu, "$1 $2")
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/gu, "")
  .toLocaleLowerCase("en")
  .split(/[^\p{L}\p{N}_$]+/u)
  .filter((part) => part.length > 1);

function walkSources(directory, root, files) {
  if (files.length >= MAX_FILES) return;
  let entries;
  try { entries = readdirSync(directory, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    if (files.length >= MAX_FILES) return;
    if (entry.name.startsWith(".") && entry.name !== ".github") continue;
    const absolute = join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!EXCLUDED_DIRS.has(entry.name)) walkSources(absolute, root, files);
      continue;
    }
    if (!entry.isFile() || !SOURCE_EXTENSIONS.has(extname(entry.name).toLowerCase())) continue;
    const path = posix(relative(root, absolute));
    if (SECRET_NAME.test(path) || /(^|\/)(?:secrets?|credentials?)(\/|$)/iu.test(path)) continue;
    try {
      const stat = lstatSync(absolute);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > MAX_FILE_BYTES) continue;
      files.push({ absolute, path, size: stat.size });
    } catch { /* archivos que desaparecen durante el recorrido se omiten */ }
  }
}

export function buildCodeContextIndex(projectRoot = ROOT) {
  const root = resolve(projectRoot);
  const files = [];
  walkSources(root, root, files);
  files.sort((a, b) => a.path.localeCompare(b.path));
  const symbols = [];
  let indexedFiles = 0;
  for (const file of files) {
    let source;
    try { source = readFileSync(file.absolute, "utf8"); } catch { continue; }
    if (source.includes("\u0000")) continue;
    indexedFiles += 1;
    const extension = extname(file.path).toLowerCase();
    const isPython = extension === ".py";
    const lines = source.replace(/\r\n/gu, "\n").split("\n");
    const digest = createHash("sha256").update(source, "utf8").digest("hex");
    for (let index = 0; index < lines.length; index += 1) {
      for (const declaration of DECLARATIONS) {
        // Python and JavaScript share the `class` keyword but not the symbol kind.
        if (isPython ? (declaration.kind === "class" || declaration.kind === "function") : (declaration.kind === "python-class" || declaration.kind === "python-function")) continue;
        const match = declaration.regex.exec(lines[index]);
        if (!match) continue;
        symbols.push({
          name: match[1],
          kind: declaration.kind,
          path: file.path,
          line: index + 1,
          rangePrecision: "declaration-line",
          fileSha256: digest,
        });
        break;
      }
      if (symbols.length >= MAX_SYMBOLS) break;
    }
    if (symbols.length >= MAX_SYMBOLS) break;
  }
  symbols.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line || a.name.localeCompare(b.name));
  return {
    schemaVersion: 1,
    generatedAt: null,
    source: "local-filesystem",
    networkAccess: false,
    contentPolicy: "symbol metadata only; source bodies are not included",
    counts: { filesDiscovered: files.length, filesIndexed: indexedFiles, symbols: symbols.length },
    symbols,
  };
}

export function searchCodeContext(index, query, limit = 30) {
  const baseTokens = tokenize(query);
  const expandedTokens = new Set(baseTokens);
  for (const group of TERM_GROUPS) {
    if (group.some((term) => baseTokens.includes(term))) {
      for (const term of group) {
        for (const token of tokenize(term)) expandedTokens.add(token);
      }
    }
  }
  const queryTokens = [...expandedTokens];
  if (queryTokens.length === 0) return [];
  const ranked = [];
  for (const symbol of index.symbols) {
    const haystack = tokenize(symbol.name + " " + symbol.path + " " + symbol.kind);
    let score = 0;
    for (const token of queryTokens) {
      if (haystack.includes(token)) score += 3;
      else if (haystack.some((part) => part.includes(token) || token.includes(part))) score += 1;
    }
    if (score > 0) ranked.push({ ...symbol, score });
  }
  return ranked.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path) || a.line - b.line)
    .slice(0, Math.max(1, Math.min(Number.isFinite(limit) ? Math.floor(limit) : 30, 100)));
}

function main() {
  const index = buildCodeContextIndex();
  const queryIndex = process.argv.indexOf("--query");
  const query = queryIndex >= 0 ? process.argv[queryIndex + 1] ?? "" : "";
  if (process.argv.includes("--json")) {
    process.stdout.write(JSON.stringify(query ? { ...index, symbols: searchCodeContext(index, query) } : index, null, 2) + "\n");
    return;
  }
  if (query) {
    const results = searchCodeContext(index, query);
    console.log("Búsqueda local de símbolos: " + results.length + " resultado(s).");
    for (const result of results) console.log(result.path + ":" + result.line + "  [" + result.kind + "] " + result.name + "  score=" + result.score);
    return;
  }
  console.log("Índice local de contexto de código");
  console.log("Archivos: " + index.counts.filesIndexed + "/" + index.counts.filesDiscovered + " | Símbolos: " + index.counts.symbols);
  console.log("Usa --query \"términos\" para buscar o --json para exportar metadatos. No se exportan cuerpos de código.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
