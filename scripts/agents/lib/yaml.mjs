// Deterministic YAML subset used by TAMV Genesis Protocol v4 governance files.
//
// Supported: block mappings, block sequences, nested structures, flow `[]` / `{}`,
// single/double-quoted scalars, plain scalars, `|` and `>` block scalars, comments.
// Rejected on purpose (fail-closed): anchors, aliases, tags, multiple documents,
// tab indentation, duplicate keys, unsupported block chomping indicators.
// The repository has no YAML dependency and governance parsing must stay deterministic.

export class YamlError extends Error {
  constructor(message, line = null) {
    super(line === null ? message : `${message} (line ${line})`);
    this.name = "YamlError";
    this.line = line;
  }
}

const PLAIN_FORBIDDEN = /[:#"'[\]{},&*!|>%@`]/u;
const NUMERIC_PLAIN = /^[+-]?(?:(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/u;
const INTEGER_PLAIN = /^[+-]?\d+$/u;

export function parseYaml(text) {
  if (typeof text !== "string") throw new TypeError("parseYaml expects a string");
  const state = { lines: String(text).replace(/^\uFEFF/u, "").split(/\r?\n/u), index: 0 };
  skipPreamble(state);
  const first = peek(state);
  if (!first) return null;
  if (first.indent !== 0) throw new YamlError("Root node must start at column 0", first.lineNo);
  const value = parseNode(state, 0);
  skipInsignificant(state);
  if (state.index < state.lines.length) {
    throw new YamlError("Unexpected content after root node", state.index + 1);
  }
  return value;
}

function skipPreamble(state) {
  skipInsignificant(state);
  while (state.index < state.lines.length) {
    const trimmed = state.lines[state.index].trim();
    if (trimmed === "---") {
      state.index += 1;
      skipInsignificant(state);
      continue;
    }
    if (trimmed === "...") {
      state.index += 1;
      skipInsignificant(state);
      continue;
    }
    break;
  }
}

function skipInsignificant(state) {
  while (state.index < state.lines.length) {
    const line = state.lines[state.index];
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      state.index += 1;
      continue;
    }
    if (/^[ ]*\t/u.test(line)) throw new YamlError("Tab indentation is not supported", state.index + 1);
    break;
  }
}

function peek(state) {
  skipInsignificant(state);
  if (state.index >= state.lines.length) return null;
  const line = state.lines[state.index];
  return { indent: indentOf(line), lineNo: state.index + 1, line };
}

function indentOf(line) {
  const match = /^ */u.exec(line);
  return match ? match[0].length : 0;
}

function isSequenceItem(line, indent) {
  const content = line.slice(indent);
  return content === "-" || content.startsWith("- ") || content.startsWith("-\t");
}

function parseNode(state, indent) {
  const next = peek(state);
  if (!next || next.indent < indent) return null;
  if (isSequenceItem(next.line, next.indent)) return parseSequence(state, next.indent);
  return parseMapping(state, next.indent);
}

function parseMapping(state, indent) {
  const result = {};
  while (true) {
    const next = peek(state);
    if (!next || next.indent < indent) break;
    if (next.indent > indent) throw new YamlError("Unexpected indentation in mapping", next.lineNo);
    if (isSequenceItem(next.line, indent)) break;
    const content = next.line.slice(indent);
    const { rawKey, rest } = splitKey(content, next.lineNo);
    const key = parseKey(rawKey, next.lineNo);
    if (Object.prototype.hasOwnProperty.call(result, key)) {
      throw new YamlError(`Duplicate key "${key}"`, next.lineNo);
    }
    state.index += 1;
    result[key] = parseMappingValue(state, rest, indent, next.lineNo);
  }
  return result;
}

function parseMappingValue(state, rest, parentIndent, lineNo) {
  if (rest === "") {
    const next = peek(state);
    if (!next) return null;
    if (next.indent > parentIndent) {
      const content = next.line.slice(next.indent);
      if (isSequenceItem(next.line, next.indent) || looksLikeMappingEntry(content)) return parseNode(state, next.indent);
      return parseMultilinePlain(state, parentIndent, next.indent);
    }
    if (next.indent === parentIndent && isSequenceItem(next.line, parentIndent)) {
      return parseSequence(state, parentIndent);
    }
    return null;
  }
  if (rest.startsWith("|") || rest.startsWith(">")) return parseBlockScalar(state, rest, parentIndent, lineNo);
  return parseInlineValue(rest, lineNo);
}

function parseMultilinePlain(state, parentIndent, blockIndent) {
  const parts = [];
  while (state.index < state.lines.length) {
    const line = state.lines[state.index];
    if (line.trim() === "") break;
    const indent = indentOf(line);
    if (indent <= parentIndent) break;
    if (indent < blockIndent) throw new YamlError("Inconsistent plain scalar indentation", state.index + 1);
    const content = line.slice(blockIndent).trim();
    if (looksLikeMappingEntry(content) && indent === blockIndent) {
      throw new YamlError("Unexpected mapping entry inside plain scalar", state.index + 1);
    }
    parts.push(content);
    state.index += 1;
  }
  return parts.join(" ").trim();
}

function parseBlockScalar(state, header, parentIndent, lineNo) {
  const style = header[0];
  const indicator = header.slice(1).trim();
  if (indicator !== "" && indicator !== "-") {
    throw new YamlError(`Unsupported block scalar indicator "${header}"`, lineNo);
  }
  const collected = [];
  let blockIndent = null;
  while (state.index < state.lines.length) {
    const line = state.lines[state.index];
    if (line.trim() === "") {
      collected.push("");
      state.index += 1;
      continue;
    }
    const indent = indentOf(line);
    if (indent <= parentIndent) break;
    if (blockIndent === null) blockIndent = indent;
    if (indent < blockIndent) throw new YamlError("Inconsistent block scalar indentation", state.index + 1);
    collected.push(line.slice(blockIndent));
    state.index += 1;
  }
  while (collected.length > 0 && collected[collected.length - 1] === "") collected.pop();
  if (collected.length === 0) return indicator === "-" ? "" : "";
  let body;
  if (style === "|") {
    body = collected.join("\n");
  } else {
    body = "";
    let previousWasText = false;
    for (const line of collected) {
      if (line === "") {
        body += "\n";
        previousWasText = false;
        continue;
      }
      if (previousWasText) body += ` ${line}`;
      else body += body !== "" && !body.endsWith("\n") ? `\n${line}` : line;
      previousWasText = true;
    }
  }
  return indicator === "-" ? body : `${body}\n`;
}

function parseSequence(state, indent) {
  const result = [];
  while (true) {
    const next = peek(state);
    if (!next || next.indent < indent) break;
    if (next.indent > indent) throw new YamlError("Unexpected indentation in sequence", next.lineNo);
    if (!isSequenceItem(next.line, indent)) break;
    const content = next.line.slice(indent);
    const afterDash = content.slice(1);
    const trimmedRest = afterDash.trim();
    if (trimmedRest === "") {
      state.index += 1;
      const child = peek(state);
      if (child && child.indent > indent) result.push(parseNode(state, child.indent));
      else result.push(null);
      continue;
    }
    const leadingSpaces = afterDash.length - afterDash.replace(/^ +/u, "").length;
    const itemColumn = indent + 1 + leadingSpaces;
    if (startsWithSequenceDash(trimmedRest)) {
      state.lines[state.index] = " ".repeat(itemColumn) + trimmedRest;
      result.push(parseSequence(state, itemColumn));
      continue;
    }
    if (looksLikeMappingEntry(trimmedRest)) {
      state.lines[state.index] = " ".repeat(itemColumn) + trimmedRest;
      result.push(parseMapping(state, itemColumn));
      continue;
    }
    state.index += 1;
    result.push(parseInlineValue(trimmedRest, next.lineNo));
  }
  return result;
}

function startsWithSequenceDash(content) {
  return content === "-" || content.startsWith("- ") || content.startsWith("-\t");
}

function looksLikeMappingEntry(content) {
  try {
    splitKey(content, 0);
    return true;
  } catch {
    return false;
  }
}

function splitKey(content, lineNo) {
  let quote = null;
  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    if (quote) {
      if (quote === '"' && character === "\\") {
        index += 1;
        continue;
      }
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    const isSeparator = character === ":" && (index === content.length - 1 || content[index + 1] === " " || content[index + 1] === "\t");
    if (isSeparator) {
      const rawKey = content.slice(0, index).trim();
      if (rawKey === "") throw new YamlError("Empty mapping key", lineNo);
      return { rawKey, rest: content.slice(index + 1).trim() };
    }
  }
  throw new YamlError("Expected 'key: value'", lineNo);
}

function parseKey(rawKey, lineNo) {
  if (rawKey.startsWith('"') || rawKey.startsWith("'")) {
    const value = parseQuoted(rawKey, lineNo);
    if (typeof value !== "string") throw new YamlError("Mapping key must be a string", lineNo);
    return value;
  }
  if (PLAIN_FORBIDDEN.test(rawKey.replace(/ /gu, ""))) {
    throw new YamlError(`Unsupported character in mapping key "${rawKey}"`, lineNo);
  }
  return rawKey;
}

function parseInlineValue(raw, lineNo) {
  const value = stripTrailingComment(raw).trim();
  if (value === "") return null;
  if (value.startsWith("[")) return parseFlowSequence(value, lineNo);
  if (value.startsWith("{")) {
    if (value === "{}") return {};
    throw new YamlError("Non-empty flow mappings are not supported", lineNo);
  }
  if (value.startsWith("&") || value.startsWith("*") || value.startsWith("!")) {
    throw new YamlError("Anchors, aliases and tags are not supported", lineNo);
  }
  if (value.startsWith("@") || value.startsWith("`")) {
    throw new YamlError(`Reserved indicator "${value[0]}" cannot start a scalar`, lineNo);
  }
  if (value.startsWith('"') || value.startsWith("'")) return parseQuoted(value, lineNo);
  return parsePlainScalar(value);
}

function parseFlowSequence(value, lineNo) {
  if (!value.endsWith("]")) throw new YamlError("Unterminated flow sequence", lineNo);
  const inner = value.slice(1, -1).trim();
  if (inner === "") return [];
  const parts = splitFlowItems(inner, lineNo);
  return parts.map((part) => parseInlineValue(part, lineNo));
}

function splitFlowItems(inner, lineNo) {
  const parts = [];
  let current = "";
  let quote = null;
  let depth = 0;
  for (let index = 0; index < inner.length; index += 1) {
    const character = inner[index];
    if (quote) {
      current += character;
      if (quote === '"' && character === "\\") {
        current += inner[index + 1] ?? "";
        index += 1;
        continue;
      }
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      current += character;
      continue;
    }
    if (character === "[" || character === "{") depth += 1;
    if (character === "]" || character === "}") depth -= 1;
    if (character === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
      continue;
    }
    current += character;
  }
  if (quote) throw new YamlError("Unterminated quoted scalar in flow sequence", lineNo);
  if (current.trim() !== "") parts.push(current.trim());
  return parts;
}

function stripTrailingComment(raw) {
  let quote = null;
  for (let index = 0; index < raw.length; index += 1) {
    const character = raw[index];
    if (quote) {
      if (quote === '"' && character === "\\") {
        index += 1;
        continue;
      }
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if (character === "#" && (index === 0 || raw[index - 1] === " " || raw[index - 1] === "\t")) {
      return raw.slice(0, index);
    }
  }
  return raw;
}

function parseQuoted(value, lineNo) {
  const quote = value[0];
  let end = -1;
  for (let index = 1; index < value.length; index += 1) {
    if (quote === '"' && value[index] === "\\") {
      index += 1;
      continue;
    }
    if (value[index] === quote) {
      if (quote === "'" && value[index + 1] === "'") {
        index += 1;
        continue;
      }
      end = index;
      break;
    }
  }
  if (end === -1) throw new YamlError("Unterminated quoted scalar", lineNo);
  const trailing = value.slice(end + 1).trim();
  if (trailing !== "") throw new YamlError("Unexpected content after quoted scalar", lineNo);
  const literal = value.slice(0, end + 1);
  if (quote === "'") return literal.slice(1, -1).replace(/''/gu, "'");
  try {
    return JSON.parse(literal);
  } catch {
    throw new YamlError("Invalid escape sequence in double-quoted scalar", lineNo);
  }
}

function parsePlainScalar(value) {
  if (value === "null" || value === "~") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (INTEGER_PLAIN.test(value) && Number.isSafeInteger(Number(value))) return Number(value);
  if (NUMERIC_PLAIN.test(value)) return Number(value);
  return value;
}

function needsQuoting(value) {
  if (value === "") return true;
  if (/^\s|\s$/u.test(value)) return true;
  if (value.startsWith("-") || value.startsWith("?") || value.startsWith(":")) return true;
  if (value.includes("\n") || value.includes("\r") || value.includes("\t")) return true;
  if (PLAIN_FORBIDDEN.test(value)) return true;
  if (value === "null" || value === "~" || value === "true" || value === "false") return true;
  if (NUMERIC_PLAIN.test(value)) return true;
  return false;
}

function renderScalar(value) {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new YamlError("Non-finite numbers are not serializable");
    return String(value);
  }
  if (typeof value === "string") return needsQuoting(value) ? JSON.stringify(value) : value;
  throw new YamlError(`Unsupported scalar type: ${typeof value}`);
}

function renderKey(key) {
  if (typeof key !== "string" || key === "") throw new YamlError("Mapping keys must be non-empty strings");
  return needsQuoting(key) || key.includes(" ") ? JSON.stringify(key) : key;
}

function renderValue(value, indent, lines) {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    return value.map((item) => renderSequenceItem(item, indent)).join("\n");
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) return "{}";
    return keys.map((key) => `${pad}${renderKey(key)}:${renderMappingValue(value[key], indent)}`).join("\n");
  }
  return `${pad}${renderScalar(value)}`;
}

function renderSequenceItem(item, indent) {
  const pad = " ".repeat(indent);
  if (Array.isArray(item)) {
    if (item.length === 0) return `${pad}- []`;
    if (item.every((entry) => entry === null || typeof entry !== "object")) {
      return `${pad}-\n${item.map((entry) => `${" ".repeat(indent + 2)}- ${renderScalar(entry)}`).join("\n")}`;
    }
    return `${pad}-\n${renderValue(item, indent + 2)}`;
  }
  if (item && typeof item === "object") {
    const keys = Object.keys(item);
    if (keys.length === 0) return `${pad}- {}`;
    const [firstKey, ...rest] = keys;
    const first = item[firstKey];
    const firstScalar = first === null || typeof first !== "object";
    const head = firstScalar
      ? `${pad}- ${renderKey(firstKey)}: ${renderScalar(first)}`
      : `${pad}- ${renderKey(firstKey)}:${renderMappingValue(first, indent + 2)}`;
    const tail = rest
      .map((key) => `${" ".repeat(indent + 2)}${renderKey(key)}:${renderMappingValue(item[key], indent + 2)}`)
      .join("\n");
    return tail === "" ? head : `${head}\n${tail}`;
  }
  return `${pad}- ${renderScalar(item)}`;
}

function renderMappingValue(value, indent) {
  if (Array.isArray(value)) {
    if (value.length === 0) return " []";
    return `\n${renderValue(value, indent + 2)}`;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) return " {}";
    return `\n${renderValue(value, indent + 2)}`;
  }
  return ` ${renderScalar(value)}`;
}

export function stringifyYaml(value) {
  if (value === null || typeof value !== "object") return `${renderScalar(value)}\n`;
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]\n";
    return `${value.map((item) => renderSequenceItem(item, 0)).join("\n")}\n`;
  }
  return `${Object.keys(value).map((key) => `${renderKey(key)}:${renderMappingValue(value[key], 0)}`).join("\n")}\n`;
}

export function parseYamlFile(text, label) {
  try {
    return parseYaml(text);
  } catch (error) {
    if (error instanceof YamlError) throw new YamlError(`${label ? `${label}: ` : ""}${error.message}`, null);
    throw error;
  }
}
