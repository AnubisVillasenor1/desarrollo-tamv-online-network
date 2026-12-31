/**
 * Native TAMV guards for regex safety / ReDoS hardening.
 * JS regex runs synchronously, so the primary defense is input bounding + non-ambiguous patterns.
 */

export const CODEQL_EXIT_CODES = {
  SUCCESS: 0,
  ANSWER_NO: 1,
  ERROR: 2,
  INSTALL_NOT_FOUND: 3,
  NO_CODE_TO_ANALYZE: 32,
  QUERY_TIMEOUT: 33,
  CANCELED: 98,
  OOM: 99,
  FATAL_INTERNAL: 100,
} as const;

export type CodeQlExitCode = (typeof CODEQL_EXIT_CODES)[keyof typeof CODEQL_EXIT_CODES];

export function describeCodeQlExitCode(code: number): string {
  switch (code) {
    case CODEQL_EXIT_CODES.SUCCESS: return "Success, normal termination.";
    case CODEQL_EXIT_CODES.ANSWER_NO: return "Command answered no.";
    case CODEQL_EXIT_CODES.ERROR: return "Error; see stderr.";
    case CODEQL_EXIT_CODES.INSTALL_NOT_FOUND: return "CodeQL install directory not found.";
    case CODEQL_EXIT_CODES.NO_CODE_TO_ANALYZE: return "No code found to analyze.";
    case CODEQL_EXIT_CODES.QUERY_TIMEOUT: return "One or more query evaluations timed out.";
    case CODEQL_EXIT_CODES.CANCELED: return "Evaluation canceled.";
    case CODEQL_EXIT_CODES.OOM: return "Out of memory.";
    case CODEQL_EXIT_CODES.FATAL_INTERNAL: return "Fatal internal error.";
    default: return "Unknown/non-standard exit code.";
  }
}

export function safeTrim(value: string): string {
  // Avoid ambiguous /^\s+|\s+$/g backtracking on pathological whitespace.
  let start = 0;
  let end = value.length;
  while (start < end && /\s/u.test(value[start]!)) start++;
  while (end > start && /\s/u.test(value[end - 1]!)) end--;
  return value.slice(start, end);
}

export function assertBoundedInput(value: string, maxLength: number, label = "input"): string {
  if (!Number.isInteger(maxLength) || maxLength < 0) throw new TypeError("maxLength must be a non-negative integer");
  if (value.length > maxLength) throw new RangeError(`${label} exceeds max length (${maxLength})`);
  return value;
}

const RISKY_PATTERNS: RegExp[] = [
  /\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)[+*{]/u, // (a+)+ / (a*)*
  /(?:\.\*|\.\+)[^)]*(?:\.\*|\.\+)/u,                 // overlapping .* ... .* (loose)
  /(^|[^\\])\\s\+\$/u,                                 // trailing whitespace ambiguity pattern
];

export function isPotentiallyUnsafeRegex(source: string): { unsafe: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (source.length > 512) reasons.push("pattern_too_long");
  for (const p of RISKY_PATTERNS) if (p.test(source)) reasons.push(`matches:${p.source}`);
  // nested quantifiers like (?:a+)+
  if (/\((?:\?:)?[^)]*(?:[+*]|\{\d+,?\d*\})[^)]*\)\s*(?:[+*]|\{\d+,?\d*\})/u.test(source)) {
    reasons.push("nested_quantifier");
  }
  return { unsafe: reasons.length > 0, reasons: [...new Set(reasons)] };
}

export function safeRegexTest(source: string, flags: string, text: string, maxInputLength = 10_000): boolean {
  assertBoundedInput(text, maxInputLength, "regex input");
  const analysis = isPotentiallyUnsafeRegex(source);
  if (analysis.unsafe) {
    throw new Error(`Potentially unsafe regex blocked: ${analysis.reasons.join(",")}`);
  }
  return new RegExp(source, flags).test(text);
}
