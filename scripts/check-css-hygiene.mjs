#!/usr/bin/env node
/**
 * CSS hygiene gate.
 *
 * Flags two defects that previously shipped unnoticed because plain `next build`
 * accepts them:
 *   1. The same selector declared twice inside the same parent context
 *      (root or the same @media/@supports block), which silently overrides earlier
 *      rules and makes the cascade hard to reason about.
 *   2. Unbalanced braces, which truncate the rest of a stylesheet at runtime.
 *
 * Usage: node scripts/check-css-hygiene.mjs [--strict] [files...]
 * Defaults to every CSS file under app/ and components/.
 */
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, resolve, sep } from "node:path"

const root = process.cwd()

function collectCssFiles(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry.startsWith(".")) continue
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) collectCssFiles(full, found)
    else if (entry.endsWith(".css")) found.push(full)
  }
  return found
}

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "")
}

function normalizeSelector(selector) {
  return selector
    .replace(/\s+/g, " ")
    .replace(/\s*([>+~,])\s*/g, "$1")
    .trim()
}

function lineAt(css, index) {
  return css.slice(0, index).split("\n").length
}

/**
 * Minimal block parser: walks declarations blocks while keeping enough context
 * to know whether a rule is nested inside an at-rule such as @media or @supports.
 */
function auditCss(css) {
  const clean = stripComments(css)
  const issues = []
  let depth = 0
  let buffer = ""
  const stack = []
  const seenByContext = new Map()

  const contextKey = (stackEntries) => stackEntries.map((entry) => entry.kind === "rule" ? `rule:${entry.selector}` : entry.header).join(" >> ") || "root"

  function flushRule(rawBody, offset) {
    // The buffer contains "<prelude>{" when a rule opens; it is parsed on "{"
    void rawBody
    void offset
  }
  void flushRule

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index]
    if (char === "{") {
      const prelude = buffer.trim()
      buffer = ""
      depth += 1
      if (prelude.startsWith("@")) {
        stack.push({ kind: "at", header: normalizeSelector(prelude) })
        continue
      }
      const context = contextKey(stack)
      const record = seenByContext.get(context) ?? { lists: new Map(), singles: new Map() }
      const line = lineAt(clean, index)
      const selectors = prelude.split(",").map(normalizeSelector).filter(Boolean)
      const listKey = selectors.join(",")
      // Mirrors stylelint no-duplicate-selectors: an exact selector list may
      // appear only once, and a single-selector rule may not repeat an earlier
      // single-selector rule. Sharing one selector across different lists is valid.
      let duplicated = record.lists.has(listKey)
      if (!duplicated) record.lists.set(listKey, line)
      if (selectors.length === 1) {
        const selector = selectors[0]
        if (record.singles.has(selector)) {
          duplicated = true
          record.lists.set(listKey, record.singles.get(selector) ?? line)
        } else {
          record.singles.set(selector, line)
        }
      }
      if (duplicated) {
        issues.push({
          rule: "no-duplicate-selectors",
          selector: listKey,
          firstLine: record.lists.get(listKey),
          line,
          context: context === "root" ? "root" : context,
        })
      }
      seenByContext.set(context, record)
      stack.push({ kind: "rule", selector: prelude })
      continue
    }
    if (char === "}") {
      depth -= 1
      buffer = ""
      stack.pop()
      if (depth < 0) {
        issues.push({ rule: "unbalanced-braces", line: lineAt(clean, index) })
        break
      }
      continue
    }
    if (char === ";") {
      buffer = ""
      continue
    }
    // Only collect prelude text outside nested declaration values.
    if (stack.length === 0 || stack[stack.length - 1].kind === "at") {
      buffer += char
      continue
    }
    // While inside a rule, look ahead for nested blocks (CSS nesting / at-rules).
    buffer += char
  }

  if (depth !== 0) issues.push({ rule: "unbalanced-braces", line: "end of file" })
  return issues
}

const files = process.argv.slice(2).filter((arg) => arg !== "--strict")
if (files.some((file) => file.startsWith("-") || !file.endsWith(".css"))) {
  console.error("Usage: node scripts/check-css-hygiene.mjs [--strict] [files...]")
  process.exit(2)
}
const targets = files.length
  ? files.map((file) => resolve(root, file))
  : [...collectCssFiles(resolve(root, "app")), ...collectCssFiles(resolve(root, "components"))]

let total = 0
for (const file of targets) {
  const css = readFileSync(file, "utf8")
  const issues = auditCss(css)
  if (!issues.length) continue
  total += issues.length
  const rel = relative(root, file).split(sep).join("/")
  for (const issue of issues) {
    if (issue.rule === "no-duplicate-selectors") {
      console.log(`${rel}:${issue.line} duplicate selector "${issue.selector}" (first declared on line ${issue.firstLine}, context: ${issue.context})`)
    } else {
      console.log(`${rel}:${issue.line} ${issue.rule}`)
    }
  }
}

const strict = process.argv.includes("--strict")
if (total) {
  // The repository still carries historical override layers. Report them so a
  // reviewer can see the cascade hotspots; fail only when --strict is requested
  // (CI for changed stylesheets should pass that flag).
  const summary = `CSS hygiene: ${total} issue(s) found in ${targets.length} stylesheet(s).`
  if (strict) {
    console.error(`\n${summary}`)
    process.exit(1)
  }
  console.log(`\n${summary} Run with --strict to fail the build.`)
} else {
  console.log(`CSS hygiene: ${targets.length} stylesheet(s) checked, no duplicate selectors or unbalanced braces.`)
}
