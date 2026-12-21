#!/usr/bin/env node
/**
 * Metadata-only inventory for an external corpus (default: the local Downloads
 * directory). It never reads file contents, never prints secrets, and only
 * hashes files when `--hash` is explicitly requested and the file is small.
 *
 * Usage:
 *   node scripts/inventory-external-corpus.mjs [root] [--json out.json] [--markdown out.md]
 *   node scripts/inventory-external-corpus.mjs --hash --max-hash-bytes 1048576
 */
import { createHash } from "node:crypto";
import { closeSync, existsSync, fstatSync, openSync, readSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const EXCLUDED_DIRS = new Set([
  "node_modules", ".git", ".next", ".vercel", ".cache", "coverage", "dist",
  ".output", ".turbo", ".yarn", ".pnpm-store", "__pycache__", ".venv", "venv",
  "$RECYCLE.BIN", "System Volume Information",
]);

const SENSITIVE_NAME_PATTERNS = [
  /recovery[-_ ]?codes?/i,
  /\.env(?:\.|$)/i,
  /(?:^|[._-])(secret|secrets|password|passwd|credential|credentials)(?:[._-]|$)/i,
  /(?:^|[._-])(?:access|api|auth|bearer|refresh|github|gitlab|vercel|hf)[-_]?tokens?(?:[._-]|$)/i,
  /(?:^|[._-])tokens?\.(?:txt|json|env|ya?ml)$/i,
  /id_rsa|id_ed25519|\.pem$|\.p12$|\.pfx$|\.key$/i,
];

const CODE_EXTENSIONS = new Set([
  ".c", ".h", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".rs", ".go",
  ".java", ".kt", ".rb", ".php", ".cs", ".swift", ".sql", ".sh", ".ps1", ".yml", ".yaml",
]);
const DOC_EXTENSIONS = new Set([".md", ".txt", ".rst", ".pdf", ".docx", ".html", ".csv", ".json", ".xml"]);
const MEDIA_EXTENSIONS = new Set([".mp4", ".mov", ".mkv", ".webm", ".mp3", ".wav", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".zip", ".7z", ".tar", ".gz"]);

const toPosix = (value) => value.split(sep).join("/");

export function isSensitiveName(name) {
  return SENSITIVE_NAME_PATTERNS.some((pattern) => pattern.test(name));
}

export function classifyFile(name) {
  const extension = extname(name).toLowerCase();
  if (isSensitiveName(name)) return "sensitive";
  if (CODE_EXTENSIONS.has(extension)) return "code";
  if (DOC_EXTENSIONS.has(extension)) return "document";
  if (MEDIA_EXTENSIONS.has(extension)) return "media";
  return "other";
}

function walk(directory, root, records, options) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (EXCLUDED_DIRS.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (options.exclude.has(entry.name)) continue;
    if (entry.isDirectory()) {
      walk(path, root, records, options);
      continue;
    }
    if (!entry.isFile()) continue;
    const category = classifyFile(entry.name);
    let fd;
    try {
      fd = openSync(path, "r");
      const st = fstatSync(fd);
      if (!st.isFile()) continue;
      const record = {
        path: toPosix(relative(root, path)),
        name: entry.name,
        extension: extname(entry.name).toLowerCase() || "(none)",
        category,
        sizeBytes: st.size,
        modifiedAt: st.mtime.toISOString(),
        directory: toPosix(dirname(relative(root, path))) || ".",
      };
      if (options.hash && category !== "sensitive" && st.size >= 0 && st.size <= options.maxHashBytes) {
        const buffer = Buffer.allocUnsafe(st.size);
        let offset = 0;
        while (offset < st.size) {
          const bytesRead = readSync(fd, buffer, offset, st.size - offset, offset);
          if (bytesRead <= 0) break;
          offset += bytesRead;
        }
        if (offset === st.size) {
          record.sha256 = createHash("sha256").update(buffer).digest("hex");
        }
      }
      records.push(record);
    } catch {
      // Skip unreadable file; inventory is metadata-only and must not fail the whole scan.
    } finally {
      if (fd !== undefined) {
        try { closeSync(fd); } catch { /* ignore */ }
      }
    }
  }
}

export function summarizeRecords(records) {
  const totals = {
    files: records.length,
    bytes: 0,
    byCategory: {},
    byCategoryBytes: {},
    byExtension: {},
    byTopLevel: {},
    byTopLevelBytes: {},
    byDirectory: {},
    sensitiveFiles: 0,
    duplicateNameAndSizeGroups: 0,
    duplicateNameAndSizeFiles: 0,
  };
  const dedupe = new Map();
  for (const record of records) {
    totals.bytes += record.sizeBytes;
    totals.byCategory[record.category] = (totals.byCategory[record.category] ?? 0) + 1;
    totals.byCategoryBytes[record.category] = (totals.byCategoryBytes[record.category] ?? 0) + record.sizeBytes;
    totals.byExtension[record.extension] = (totals.byExtension[record.extension] ?? 0) + 1;
    const topLevel = record.path.includes("/") ? record.path.split("/")[0] : ".";
    totals.byTopLevel[topLevel] = (totals.byTopLevel[topLevel] ?? 0) + 1;
    totals.byTopLevelBytes[topLevel] = (totals.byTopLevelBytes[topLevel] ?? 0) + record.sizeBytes;
    totals.byDirectory[record.directory] = (totals.byDirectory[record.directory] ?? 0) + 1;
    if (record.category === "sensitive") totals.sensitiveFiles += 1;
    const key = `${record.name}\0${record.sizeBytes}`;
    dedupe.set(key, (dedupe.get(key) ?? 0) + 1);
  }
  for (const count of dedupe.values()) {
    if (count > 1) {
      totals.duplicateNameAndSizeGroups += 1;
      totals.duplicateNameAndSizeFiles += count;
    }
  }
  const sortObject = (value) =>
    Object.fromEntries(
      Object.entries(value).sort(([leftKey, leftValue], [rightKey, rightValue]) => rightValue - leftValue || leftKey.localeCompare(rightKey)),
    );
  totals.byCategory = sortObject(totals.byCategory);
  totals.byCategoryBytes = sortObject(totals.byCategoryBytes);
  totals.byExtension = sortObject(totals.byExtension);
  totals.byTopLevel = sortObject(totals.byTopLevel);
  totals.byTopLevelBytes = sortObject(totals.byTopLevelBytes);
  totals.byDirectory = sortObject(totals.byDirectory);
  return totals;
}

export function buildActionableList(records, limit = 200) {
  const priority = { code: 0, document: 1, other: 2, media: 3, sensitive: 4 };
  return [...records]
    .filter((record) => record.category === "code" || record.category === "document")
    .filter((record) => record.sizeBytes > 0 && record.sizeBytes <= 5 * 1024 * 1024)
    .sort((left, right) => (priority[left.category] ?? 9) - (priority[right.category] ?? 9) || left.path.localeCompare(right.path))
    .slice(0, limit)
    .map(({ path, category, extension, sizeBytes }) => ({ path, category, extension, sizeBytes }));
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MiB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GiB`;
}

export function renderMarkdown(report) {
  const lines = [
    `# Inventario externo de ${report.rootLabel}`,
    "",
    `- Generado: ${report.generatedAt}`,
    `- Archivos: ${report.totals.files}`,
    `- Tamaño total: ${formatBytes(report.totals.bytes)}`,
    `- Archivos sensibles (solo metadatos, no leídos): ${report.totals.sensitiveFiles}`,
    `- Grupos de nombres duplicados por nombre+tamaño: ${report.totals.duplicateNameAndSizeGroups}`,
    "",
    "## Distribución por categoría",
    "",
    "| Categoría | Archivos | Tamaño |",
    "|---|---:|---:|",
    ...Object.entries(report.totals.byCategory).map(
      ([category, count]) => `| ${category} | ${count} | ${formatBytes(report.totals.byCategoryBytes[category] ?? 0)} |`,
    ),
    "",
    "## Directorios de primer nivel",
    "",
    "| Directorio | Archivos | Tamaño |",
    "|---|---:|---:|",
    ...Object.entries(report.totals.byTopLevel)
      .slice(0, 40)
      .map(([directory, count]) => `| \`${directory}\` | ${count} | ${formatBytes(report.totals.byTopLevelBytes[directory] ?? 0)} |`),
    "",
    "## Extensiones más frecuentes",
    "",
    "| Extensión | Archivos |",
    "|---|---:|",
    ...Object.entries(report.totals.byExtension).slice(0, 25).map(([extension, count]) => `| ${extension} | ${count} |`),
    "",
    "## Candidatos accionables (código y documentación, hasta 5 MiB)",
    "",
    `- Total de candidatos: ${report.actionableCount ?? report.actionable.length}${report.actionableTruncated ? " (lista truncada a 40 en este resumen)" : ""}`,
    "",
    ...report.actionable.slice(0, 40).map((record) => `- \`${record.path}\` (${record.category}, ${formatBytes(record.sizeBytes)})`),
    "",
    "> Este inventario es solo de metadatos. No lee ni publica el contenido de archivos marcados como sensibles.",
  ];
  return `${lines.join("\n")}\n`;
}

export function buildReport(root, options = {}) {
  if (!existsSync(root)) throw new Error(`Root does not exist: ${root}`);
  const records = [];
  walk(root, root, records, {
    hash: options.hash === true,
    maxHashBytes: options.maxHashBytes ?? 1024 * 1024,
    exclude: new Set(options.exclude ?? []),
  });
  const candidates = buildActionableList(records, Number.POSITIVE_INFINITY);
  const actionableLimit = options.actionableLimit ?? 200;
  return {
    schemaVersion: "1.0",
    rootLabel: basename(resolve(root)),
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    method: "Metadata-only walk. Contents are not read. Sensitive filenames are classified without opening the file.",
    totals: summarizeRecords(records),
    actionable: candidates.slice(0, actionableLimit),
    actionableCount: candidates.length,
    actionableTruncated: candidates.length > actionableLimit,
    records,
  };
}

function parseArgs(argv) {
  const options = { root: process.cwd(), json: null, markdown: null, hash: false, maxHashBytes: 1024 * 1024, exclude: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--json") options.json = argv[++index];
    else if (arg === "--markdown") options.markdown = argv[++index];
    else if (arg === "--hash") options.hash = true;
    else if (arg === "--max-hash-bytes") options.maxHashBytes = Number(argv[++index]);
    else if (arg === "--exclude") options.exclude.push(argv[++index]);
    else if (!arg.startsWith("--")) options.root = arg;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const options = parseArgs(process.argv.slice(2));
  const report = buildReport(options.root, {
    hash: options.hash,
    maxHashBytes: options.maxHashBytes,
    exclude: options.exclude,
  });
  const markdown = renderMarkdown(report);
  if (options.json) writeFileSync(resolve(options.json), `${JSON.stringify(report, null, 2)}\n`);
  else process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (options.markdown) writeFileSync(resolve(options.markdown), markdown);
}
