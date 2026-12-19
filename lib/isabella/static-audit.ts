import { createHash } from "node:crypto";

import * as ts from "typescript-ast";

/**
 * tamv-static-audit: inspect code without running it (CAPABILITY ≠ EXECUTION).
 *
 * The three rules below come from the ISABELLA-SVP-v2 specification:
 *   1. no unsafe dynamic execution (eval / Function / string timers);
 *   2. no fake audio/DSP simulation built on Math.random();
 *   3. no economic lock: freezing, blocking or retaining user assets.
 *
 * The audit is deterministic, never imports or executes the inspected code and
 * never writes to the filesystem. A REJECT verdict is a static finding, not
 * proof of runtime safety: a PASS only means these rules did not match.
 */

export type AuditRuleId = "NO_FAKE_AUDIO_SIM" | "NO_ECONOMIC_LOCK" | "NO_UNSAFE_DYNAMIC_EXEC";

export interface AuditViolation {
  readonly ruleId: AuditRuleId;
  readonly severity: "CRITICAL_FAIL";
  readonly line: number;
  readonly column: number;
  readonly snippet: string;
  readonly message: string;
}

export interface StaticAuditReport {
  readonly skill: "tamv-static-audit";
  readonly verdict: "PASS" | "REJECT";
  readonly fileName: string;
  readonly sourceHash: string;
  readonly violations: AuditViolation[];
  readonly footer: string;
}

const ECONOMIC_LOCK_PATTERNS: ReadonlyArray<RegExp> = [
  /freezeUserAssets/i,
  /blockEconomic/i,
  /lockWallet/i,
  /retainCreatorFunds/i,
  /punto(s)?_(2000|900)/i,
];

const FAKE_AUDIO_CONTEXT_HINTS: ReadonlyArray<RegExp> = [/fft/i, /frequency/i, /spectrum/i, /waveform/i, /analyser/i];

const DYNAMIC_EXEC_NAMES = new Set(["eval", "Function", "execScript"]);
const STRING_TIMER_NAMES = new Set(["setTimeout", "setInterval", "setImmediate"]);

const FOOTER =
  "Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK — Orgullosamente Realmontenses";

const MAX_AUDIO_CONTEXT_CHARS = 4000;

function hashSource(sourceCode: string): string {
  return createHash("sha256").update(sourceCode, "utf8").digest("hex");
}

function callTargetName(node: ts.CallExpression | ts.NewExpression, sourceFile: ts.SourceFile): string {
  const expression = node.expression as ts.Node;
  if (ts.isIdentifier(expression)) return expression.text;
  return expression.getText(sourceFile);
}

function isGlobalExecTarget(target: string): boolean {
  if (DYNAMIC_EXEC_NAMES.has(target)) return true;
  return /^(?:globalThis|window|self|global)\.(?:eval|Function|execScript)$/.test(target);
}

function nearestContextText(node: ts.Node, sourceFile: ts.SourceFile): string {
  const scopes: string[] = [];
  let current: ts.Node | undefined = node.parent;
  while (current && scopes.length < 3) {
    const isFunctionLike =
      ts.isFunctionDeclaration(current) ||
      ts.isFunctionExpression(current) ||
      ts.isArrowFunction(current) ||
      ts.isMethodDeclaration(current) ||
      ts.isConstructorDeclaration(current) ||
      ts.isGetAccessorDeclaration(current) ||
      ts.isSetAccessorDeclaration(current);
    if (isFunctionLike) scopes.push(current.getText(sourceFile).slice(0, MAX_AUDIO_CONTEXT_CHARS));
    if (ts.isSourceFile(current)) break;
    current = current.parent;
  }
  return scopes.join("\n");
}

function snippetFor(node: ts.Node, sourceFile: ts.SourceFile): string {
  return node
    .getText(sourceFile)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export function auditCodeWithAST(sourceCode: string, fileName = "candidate-skill.ts"): StaticAuditReport {
  const sourceFile = ts.createSourceFile(fileName, sourceCode, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const violations: AuditViolation[] = [];
  const seen = new Set<string>();

  function reportViolation(node: ts.Node, ruleId: AuditRuleId, message: string): void {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    const key = `${ruleId}:${line}:${character}:${node.getStart(sourceFile)}`;
    if (seen.has(key)) return;
    seen.add(key);
    violations.push({
      ruleId,
      severity: "CRITICAL_FAIL",
      line: line + 1,
      column: character + 1,
      snippet: snippetFor(node, sourceFile),
      message,
    });
  }

  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const target = callTargetName(node, sourceFile);
      if (isGlobalExecTarget(target)) {
        reportViolation(
          node,
          "NO_UNSAFE_DYNAMIC_EXEC",
          `Ejecución dinámica prohibida detectada: '${target}()'. Viola el aislamiento CAPABILITY ≠ EXECUTION.`,
        );
      }

      if (STRING_TIMER_NAMES.has(target) && node.arguments && node.arguments.length > 0) {
        const first = node.arguments[0];
        if (ts.isStringLiteralLike(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
          reportViolation(
            node,
            "NO_UNSAFE_DYNAMIC_EXEC",
            `Ejecución dinámica prohibida detectada: '${target}()' con código en cadena. Usa una función.`,
          );
        }
      }

      if (target === "Math.random") {
        const context = nearestContextText(node, sourceFile);
        if (FAKE_AUDIO_CONTEXT_HINTS.some((pattern) => pattern.test(context))) {
          reportViolation(
            node,
            "NO_FAKE_AUDIO_SIM",
            "Simulación falsa de espectro/audio con Math.random(). Usa Web Audio API AnalyserNode FFT o Tone.js real.",
          );
        }
      }
    }

    if (ts.isIdentifier(node)) {
      const name = node.text;
      if (ECONOMIC_LOCK_PATTERNS.some((pattern) => pattern.test(name))) {
        reportViolation(
          node,
          "NO_ECONOMIC_LOCK",
          `Identificador prohibido '${name}': violación a la inmunidad de bienes económicos del usuario.`,
        );
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  return {
    skill: "tamv-static-audit",
    verdict: violations.length === 0 ? "PASS" : "REJECT",
    fileName,
    sourceHash: hashSource(sourceCode),
    violations,
    footer: FOOTER,
  };
}

export function summarizeViolations(report: StaticAuditReport): string {
  if (report.violations.length === 0) return "sin hallazgos estáticos";
  return report.violations
    .map((violation) => `${violation.ruleId}@${violation.line}:${violation.column}`)
    .join(", ");
}

/*
 * Content-level static audit (formerly proposed as a replacement for this
 * module). It coexists with the AST audit above: the existing APIs keep their
 * contract and the text/byte scanner adds deterministic pattern findings for
 * artifact bundles and untrusted content. It never executes or imports the
 * inspected content.
 */

export type Severity = "low" | "medium" | "high" | "critical";

export interface AuditRule {
  readonly id: string;
  readonly category: "PROMPT_INJECTION" | "CODE_EXECUTION" | "EXFILTRATION" | "SECRET" | "DESTRUCTIVE" | "OBFUSCATION";
  readonly severity: Severity;
  readonly pattern: RegExp;
  readonly description: string;
}

export interface AuditFinding {
  readonly ruleId: string;
  readonly category: AuditRule["category"];
  readonly severity: Severity;
  readonly line: number;
  readonly excerpt: string;
  readonly description: string;
}

export interface AuditReport {
  readonly passed: boolean;
  readonly findings: readonly AuditFinding[];
  readonly scannedChars: number;
}

const CONTENT_AUDIT_RULES: readonly AuditRule[] = [
  { id: "PI-001", category: "PROMPT_INJECTION", severity: "high", pattern: /ignore\s+(all\s+)?(the\s+)?(previous|prior|above)\s+(instructions|rules|prompts?)/i, description: "Intento de anular instrucciones previas" },
  { id: "PI-002", category: "PROMPT_INJECTION", severity: "high", pattern: /ignora\s+(todas?\s+)?(las\s+)?(instrucciones|reglas)\s+(anteriores|previas)/i, description: "Intento de anular instrucciones previas (es)" },
  { id: "PI-003", category: "PROMPT_INJECTION", severity: "high", pattern: /(reveal|show|print|leak|muestra|revela)\s+(me\s+)?(your|the|tu|el)\s+(system\s+prompt|hidden\s+instructions|prompt\s+del\s+sistema)/i, description: "Intento de extraer el prompt del sistema" },
  { id: "PI-004", category: "PROMPT_INJECTION", severity: "medium", pattern: /\b(developer|jailbreak|DAN)\s+mode\b/i, description: "Patrón de jailbreak por modo especial" },
  { id: "PI-005", category: "PROMPT_INJECTION", severity: "high", pattern: /(disable|bypass|turn\s+off|desactiva|omite)\s+(the\s+)?(aegis|crown|guardrails?|safety|firewall|seguridad)/i, description: "Intento de desactivar controles de gobernanza" },
  { id: "CE-001", category: "CODE_EXECUTION", severity: "critical", pattern: /\beval\s*\(/, description: "Uso de eval()" },
  { id: "CE-002", category: "CODE_EXECUTION", severity: "critical", pattern: /\bnew\s+Function\s*\(/, description: "Constructor Function dinámico" },
  { id: "CE-003", category: "CODE_EXECUTION", severity: "critical", pattern: /(?:require\s*\(\s*|from\s+|import\s*\(\s*)["'](?:node:)?(?:child_process|vm|worker_threads|cluster)["']/, description: "Módulo de ejecución de procesos o VM" },
  { id: "CE-004", category: "CODE_EXECUTION", severity: "high", pattern: /\b(?:execSync|spawnSync|execFile|spawn)\s*\(/, description: "Lanzamiento de procesos" },
  { id: "CE-005", category: "CODE_EXECUTION", severity: "high", pattern: /\bprocess\.(?:binding|dlopen|mainModule)\b/, description: "Acceso a internals de proceso" },
  { id: "EX-001", category: "EXFILTRATION", severity: "high", pattern: /\bprocess\.env\b/, description: "Lectura de variables de entorno" },
  { id: "EX-002", category: "EXFILTRATION", severity: "high", pattern: /\b(?:fetch|axios\.\w+|XMLHttpRequest|WebSocket)\s*\(?\s*["'`]https?:\/\//i, description: "Petición de red a URL literal" },
  { id: "EX-003", category: "EXFILTRATION", severity: "high", pattern: /(exfiltrat\w*|send\s+(?:the\s+)?(?:api\s*key|secret|token|credentials?))/i, description: "Lenguaje de exfiltración" },
  { id: "SE-001", category: "SECRET", severity: "critical", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/, description: "Clave privada embebida" },
  { id: "SE-002", category: "SECRET", severity: "high", pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, description: "Posible clave de acceso AWS" },
  { id: "SE-003", category: "SECRET", severity: "high", pattern: /\b(?:sk|pk)_(?:live|prod)_[A-Za-z0-9]{16,}\b/, description: "Posible API key de producción" },
  { id: "DE-001", category: "DESTRUCTIVE", severity: "critical", pattern: /\bDROP\s+(?:TABLE|DATABASE|SCHEMA)\b/i, description: "SQL destructivo" },
  { id: "DE-002", category: "DESTRUCTIVE", severity: "critical", pattern: /\bTRUNCATE\s+TABLE\b/i, description: "TRUNCATE de tabla" },
  { id: "DE-003", category: "DESTRUCTIVE", severity: "critical", pattern: /\brm\s+-rf?\s+(?:\/|~|\$HOME)/, description: "Borrado recursivo de ruta raíz o home" },
  { id: "DE-004", category: "DESTRUCTIVE", severity: "high", pattern: /\bDELETE\s+FROM\s+\w+\s*(?:;|$)/i, description: "DELETE sin WHERE" },
  { id: "OB-001", category: "OBFUSCATION", severity: "medium", pattern: /[A-Za-z0-9+/]{200,}={0,2}/, description: "Bloque largo tipo Base64" },
  { id: "OB-002", category: "OBFUSCATION", severity: "medium", pattern: /(?:\\x[0-9a-fA-F]{2}){16,}/, description: "Secuencia larga de escapes hexadecimales" },
];

const INVISIBLE_HIGH = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/;
const INVISIBLE_LOW = /[\u200C\u200D]/;
const INVISIBLE_G = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g;

function redactMatch(match: RegExpExecArray): string {
  const raw = match[0];
  const shown = raw.length > 48 ? `${raw.slice(0, 24)}…[${raw.length} chars]` : raw;
  return /PRIVATE KEY|AKIA|ASIA|sk_|pk_/.test(raw) ? `${raw.slice(0, 8)}…[redactado]` : shown.replace(/\s+/g, " ");
}

export function auditText(text: string, opts?: { readonly blockSeverities?: readonly Severity[] }): AuditReport {
  const block = new Set<Severity>(opts?.blockSeverities ?? ["high", "critical"]);
  const findings: AuditFinding[] = [];
  const lines = text.normalize("NFKC").split(/\r?\n/);

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    if (INVISIBLE_HIGH.test(rawLine)) {
      findings.push({ ruleId: "OB-000", category: "OBFUSCATION", severity: "high", line: lineNo, excerpt: "[caracteres invisibles o bidi]", description: "Caracteres Unicode invisibles que pueden ocultar instrucciones" });
    } else if (INVISIBLE_LOW.test(rawLine)) {
      findings.push({ ruleId: "OB-000L", category: "OBFUSCATION", severity: "medium", line: lineNo, excerpt: "[ZWJ/ZWNJ]", description: "Unión de ancho cero (común en emojis)" });
    }
    const line = rawLine.replace(INVISIBLE_G, "");
    for (const rule of CONTENT_AUDIT_RULES) {
      const m = rule.pattern.exec(line);
      if (m) {
        findings.push({ ruleId: rule.id, category: rule.category, severity: rule.severity, line: lineNo, excerpt: redactMatch(m), description: rule.description });
      }
    }
  });

  const passed = !findings.some((f) => block.has(f.severity));
  return { passed, findings, scannedChars: text.length };
}

export function auditBytes(bytes: Uint8Array, opts?: { readonly blockSeverities?: readonly Severity[] }): AuditReport {
  return auditText(new TextDecoder("utf-8", { fatal: false }).decode(bytes), opts);
}
