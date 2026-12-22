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
