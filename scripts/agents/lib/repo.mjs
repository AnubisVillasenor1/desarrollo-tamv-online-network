import { createHash } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

export const IGNORED_DIRECTORIES = new Set([".git", "node_modules", ".next", ".vercel", "coverage", "artifacts"]);

export function toPosix(path) {
  return path.split(sep).join("/");
}

export function findRepoRoot(start = process.cwd()) {
  let current = resolve(start);
  while (true) {
    if (existsSync(join(current, "AGENTS.md")) && existsSync(join(current, "package.json"))) return current;
    const parent = dirname(current);
    if (parent === current) throw new Error(`Repository root not found from ${start}`);
    current = parent;
  }
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const options = { write: false, check: false, json: false, quiet: false, root: null };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--write") options.write = true;
    else if (argument === "--check") options.check = true;
    else if (argument === "--json") options.json = true;
    else if (argument === "--quiet") options.quiet = true;
    else if (argument === "--root") {
      const value = argv[index + 1];
      if (!value) throw new Error("--root requires a directory");
      options.root = resolve(value);
      index += 1;
    } else if (argument === "--help" || argument === "-h") options.help = true;
    else throw new Error(`Unknown argument: ${argument}`);
  }
  if (options.write && options.check) throw new Error("--write and --check are mutually exclusive");
  return options;
}

export function resolveRoot(options = {}) {
  return options.root ? findRepoRoot(options.root) : findRepoRoot(process.cwd());
}

export function sha256(input) {
  return createHash("sha256").update(input).digest("hex");
}

export function sha256File(root, relativePath) {
  return sha256(readFileSync(join(root, relativePath)));
}

export function exists(root, relativePath) {
  return existsSync(join(root, relativePath));
}

export function isDirectory(root, relativePath) {
  const absolute = join(root, relativePath);
  return existsSync(absolute) && lstatSync(absolute).isDirectory();
}

export function readText(root, relativePath) {
  return readFileSync(join(root, relativePath), "utf8");
}

export function readJson(root, relativePath) {
  return JSON.parse(readText(root, relativePath));
}

export function writeText(root, relativePath, content) {
  const absolute = assertInside(root, relativePath);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, content, "utf8");
}

export function writeJson(root, relativePath, value) {
  writeText(root, relativePath, `${JSON.stringify(value, null, 2)}\n`);
}

export function assertInside(root, relativePath) {
  if (isAbsolute(relativePath)) throw new Error(`Refusing absolute path: ${relativePath}`);
  const absolute = resolve(root, relativePath);
  const rel = relative(root, absolute);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error(`Refusing path outside repository: ${relativePath}`);
  return absolute;
}

export function assertInsideDirectory(root, baseRelativeDir, relativePath) {
  const absolute = assertInside(root, relativePath);
  const base = resolve(root, baseRelativeDir);
  const rel = relative(base, absolute);
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) {
    throw new Error(`Refusing to write outside ${baseRelativeDir}: ${relativePath}`);
  }
  return absolute;
}

export function walkFiles(root, relativeDir, { ignore = IGNORED_DIRECTORIES, ignorePaths = [] } = {}) {
  const collected = [];
  const start = join(root, relativeDir);
  if (!existsSync(start)) return collected;
  const ignoredAbsolute = new Set(ignorePaths.map((entry) => resolve(root, entry)));
  const visit = (absoluteDir) => {
    const entries = readdirSync(absoluteDir, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name));
    for (const entry of entries) {
      const absolute = join(absoluteDir, entry.name);
      if (ignoredAbsolute.has(absolute)) continue;
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        if (ignore.has(entry.name)) continue;
        visit(absolute);
        continue;
      }
      if (entry.isFile()) collected.push(toPosix(relative(root, absolute)));
    }
  };
  if (statSync(start).isDirectory()) visit(start);
  else collected.push(toPosix(relative(root, start)));
  return collected.sort();
}

export function hashFileList(root, files) {
  const lines = files
    .slice()
    .sort()
    .map((file) => `${file}\0${sha256(readFileSync(join(root, file)))}\n`)
    .join("");
  return { fileCount: files.length, digest: sha256(lines), bytes: files.reduce((total, file) => total + statSync(join(root, file)).size, 0) };
}

export function hashDirectory(root, relativeDir) {
  const files = walkFiles(root, relativeDir);
  return hashFileList(root, files);
}

// Content digest of a directory tree that does not depend on where the tree
// lives: identical skills in two provider roots hash identically.
export function hashTree(root, relativeDir) {
  const prefix = relativeDir.endsWith("/") ? relativeDir : `${relativeDir}/`;
  const files = walkFiles(root, relativeDir).map((file) => ({ relative: file.slice(prefix.length), absolute: file }));
  files.sort((left, right) => left.relative.localeCompare(right.relative));
  const lines = files.map((file) => `${file.relative}\0${sha256(readFileSync(join(root, file.absolute)))}\n`).join("");
  return {
    fileCount: files.length,
    digest: sha256(lines),
    bytes: files.reduce((total, file) => total + statSync(join(root, file.absolute)).size, 0),
  };
}

export function canonicalJson(value) {
  return `${JSON.stringify(sortValue(value), null, 2)}\n`;
}

function sortValue(value) {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) sorted[key] = sortValue(value[key]);
    return sorted;
  }
  return value;
}
