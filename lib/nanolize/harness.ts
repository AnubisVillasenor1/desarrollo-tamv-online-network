/**
 * Arnés Nanolize: reducir código sin cambiar su comportamiento observable.
 *
 * Adaptación nativa y determinista de la idea de verificación de «Nanolize Code
 * with Agents»: la conducta de referencia se congela antes de ver el candidato,
 * cada rol recibe sólo lo que le corresponde y el veredicto queda atado a la
 * huella del contenido verificado. Este módulo es puro: no ejecuta código. La
 * ejecución vive en `scripts/nanolize.mjs`, sólo desde la línea de órdenes.
 */
import { createHash } from "node:crypto";

export type Outcome = { ok: true; value: unknown } | { ok: false; error: string };

export interface FrozenCase {
  id: string;
  args: unknown[];
  expected: Outcome;
}

export interface FrozenSpec {
  schema: "tamv-nanolize-spec/v1";
  task: string;
  exportName: string;
  baselineSha256: string;
  cases: FrozenCase[];
  specSha256: string;
}

export type VerdictStatus = "succeeded" | "completed_with_gaps" | "delivered_with_failures";

export interface Verdict {
  status: VerdictStatus;
  candidateSha256: string;
  specSha256: string;
  passed: number;
  failed: string[];
  gaps: string[];
  tokens: { baseline: number; candidate: number; reductionRatio: number };
  verdictSha256: string;
}

export const sha256 = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");

/** JSON con claves ordenadas que distingue undefined, NaN e infinitos. */
export function stable(value: unknown): string {
  if (value === undefined) return '"__undefined__"';
  if (typeof value === "number" && !Number.isFinite(value)) return `"__${String(value)}__"`;
  if (typeof value === "bigint") return `"__bigint__${value}"`;
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value instanceof Date) return `"__date__${value.getTime()}"`;
  if (value instanceof Map) return `{"__map__":${stable([...value])}}`;
  if (value instanceof Set) return `{"__set__":${stable([...value])}}`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? `"__${typeof value}__"`;
}

/** Medida aproximada (4 caracteres por token) sin comentarios ni espacios repetidos. */
export function approximateTokens(source: string): number {
  const compact = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1").replace(/\s+/g, " ").trim();
  return Math.ceil(compact.length / 4);
}

export function staticImports(source: string): string[] {
  const found = new Set<string>();
  const pattern = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)["']([^"']+)["']/g;
  for (const match of source.matchAll(pattern)) found.add(match[1]);
  return [...found].sort();
}

const CAPABILITIES: readonly [string, RegExp][] = [
  ["procesos", /node:child_process|["']child_process["']/],
  ["archivos", /node:fs|["']fs(?:\/promises)?["']/],
  ["red", /\bfetch\s*\(|node:(?:http|https|net|dgram|tls)|\bWebSocket\b/],
  ["código dinámico", /\beval\s*\(|\bnew\s+Function\b|\bimport\s*\(\s*[^"'\s)]/],
  ["entorno", /\bprocess\.env\b/],
];

/** Señales estáticas de lo que el candidato añade. No es un sandbox. */
export function analyzeCandidate(baseline: string, candidate: string) {
  const before = new Set(staticImports(baseline));
  const addedImports = staticImports(candidate).filter((name) => !before.has(name));
  const addedCapabilities = CAPABILITIES.filter(([, pattern]) => pattern.test(candidate) && !pattern.test(baseline)).map(([name]) => name);
  const baselineTokens = approximateTokens(baseline);
  const candidateTokens = approximateTokens(candidate);
  return {
    addedImports,
    addedCapabilities,
    tokens: {
      baseline: baselineTokens,
      candidate: candidateTokens,
      reductionRatio: baselineTokens === 0 ? 0 : Math.round((1 - candidateTokens / baselineTokens) * 1000) / 1000,
    },
  };
}

const specDigest = (spec: Omit<FrozenSpec, "specSha256">): string => sha256(stable(spec));

export function freezeSpec(input: { task: string; exportName: string; baselineSource: string; cases: FrozenCase[] }): FrozenSpec {
  if (input.cases.length === 0) throw new Error("Una especificación sin casos no verifica nada.");
  if (new Set(input.cases.map((item) => item.id)).size !== input.cases.length) throw new Error("Hay identificadores de caso repetidos.");
  const spec = {
    schema: "tamv-nanolize-spec/v1" as const,
    task: input.task,
    exportName: input.exportName,
    baselineSha256: sha256(input.baselineSource),
    cases: input.cases,
  };
  return { ...spec, specSha256: specDigest(spec) };
}

/**
 * Centinelas: el comparador debe aceptar un resultado igual y rechazar uno
 * distinto. Si no distingue, ningún «todo pasa» tiene valor.
 */
export function comparatorIsSound(spec: FrozenSpec): boolean {
  const expected = spec.cases[0].expected;
  return stable(expected) === stable(structuredClone(expected)) && stable(expected) !== stable({ ok: true, value: { sentinel: spec.specSha256 } });
}

export function judge(input: {
  spec: FrozenSpec;
  baselineSource: string;
  candidateSource: string;
  outcomes: Record<string, Outcome>;
}): Verdict {
  const { spec, baselineSource, candidateSource, outcomes } = input;
  const { specSha256, ...body } = spec;
  if (specDigest(body) !== specSha256) throw new Error("La especificación congelada fue modificada.");
  if (sha256(baselineSource) !== spec.baselineSha256) throw new Error("La referencia cambió desde que se congeló.");
  if (!comparatorIsSound(spec)) throw new Error("El comparador no distingue resultados; no se emite veredicto.");

  const failed = spec.cases.filter((item) => !outcomes[item.id] || stable(outcomes[item.id]) !== stable(item.expected)).map((item) => item.id);
  const analysis = analyzeCandidate(baselineSource, candidateSource);
  const gaps: string[] = [];
  if (spec.cases.length < 3) gaps.push("Menos de tres casos: la cobertura de conducta es débil.");
  if (analysis.addedImports.length > 0) gaps.push(`Importaciones nuevas: ${analysis.addedImports.join(", ")}.`);
  if (analysis.addedCapabilities.length > 0) gaps.push(`Capacidades nuevas: ${analysis.addedCapabilities.join(", ")}.`);
  if (analysis.tokens.candidate >= analysis.tokens.baseline) gaps.push("El candidato no es más pequeño que la referencia.");

  const verdict = {
    status: (failed.length > 0 ? "delivered_with_failures" : gaps.length > 0 ? "completed_with_gaps" : "succeeded") as VerdictStatus,
    candidateSha256: sha256(candidateSource),
    specSha256,
    passed: spec.cases.length - failed.length,
    failed,
    gaps,
    tokens: analysis.tokens,
  };
  return { ...verdict, verdictSha256: sha256(stable(verdict)) };
}

/** Un veredicto sólo vale para el contenido exacto que se verificó. */
export function verdictMatches(verdict: Verdict, candidateSource: string): boolean {
  const { verdictSha256, ...body } = verdict;
  return sha256(stable(body)) === verdictSha256 && sha256(candidateSource) === verdict.candidateSha256;
}

export type NanolizeRole = "author" | "test_designer" | "controller";

/** Cortafuegos de información entre roles. */
export function viewFor(role: NanolizeRole, bundle: { spec: FrozenSpec; baselineSource: string; candidateSource?: string; verdict?: Verdict }) {
  const { spec } = bundle;
  if (role === "author") return { task: spec.task, exportName: spec.exportName, baselineSource: bundle.baselineSource };
  if (role === "test_designer") return { task: spec.task, exportName: spec.exportName, baselineSource: bundle.baselineSource, cases: spec.cases };
  return {
    specSha256: spec.specSha256,
    verdict: bundle.verdict ? { status: bundle.verdict.status, candidateSha256: bundle.verdict.candidateSha256, passed: bundle.verdict.passed, failedCount: bundle.verdict.failed.length } : null,
  };
}
