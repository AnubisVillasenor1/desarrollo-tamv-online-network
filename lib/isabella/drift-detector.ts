// Proyecto impulsado con tecnología latinoamericana TAMV ONLINE NETWORK · Orgullosamente Realmontenses
//
// Drift detector for Isabella native ML governance. It is a deterministic,
// purely statistical signal (KS, PSI, optional MMD with a fixed PRNG seed); it
// does not establish fairness, safety, causality or production readiness.

export type DriftStatus = "OK" | "CRITICAL" | "UNKNOWN";

export interface DriftOptions {
  readonly psiBins?: number;
  readonly psiThreshold?: number;
  readonly ksAlpha?: number;
  readonly minSamples?: number;
  readonly mmdMaxSamples?: number;
  readonly mmdPermutations?: number;
  readonly seed?: number;
}

export interface DriftInput {
  readonly referenceScalars: ArrayLike<number>;
  readonly productionScalars: ArrayLike<number>;
  readonly referenceEmbeddings?: readonly ArrayLike<number>[];
  readonly productionEmbeddings?: readonly ArrayLike<number>[];
}

export interface DriftReport {
  readonly ksStatistic: number;
  readonly ksPValue: number;
  readonly psi: number;
  readonly mmd2: number;
  readonly mmdDistance: number;
  readonly mmdPValue: number | null;
  readonly sampleSize: number;
  readonly referenceSize: number;
  readonly status: DriftStatus;
  readonly driftDetected: boolean;
  readonly reasons: readonly string[];
}

export class DriftInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DriftInputError";
  }
}

function toSorted(values: ArrayLike<number>, label: string): Float64Array {
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) {
    const v = values[i] as number;
    if (!Number.isFinite(v)) throw new DriftInputError(`${label}[${i}] no es finito`);
    out[i] = v;
  }
  out.sort();
  return out;
}

export function ksStatistic(refSorted: Float64Array, prodSorted: Float64Array): number {
  const n = refSorted.length;
  const m = prodSorted.length;
  let i = 0;
  let j = 0;
  let d = 0;
  while (i < n && j < m) {
    const x = Math.min(refSorted[i] as number, prodSorted[j] as number);
    while (i < n && (refSorted[i] as number) <= x) i++;
    while (j < m && (prodSorted[j] as number) <= x) j++;
    d = Math.max(d, Math.abs(i / n - j / m));
  }
  return d;
}

export function ksPValue(d: number, n: number, m: number): number {
  if (d <= 0) return 1;
  const en = Math.sqrt((n * m) / (n + m));
  const lambda = (en + 0.12 + 0.11 / en) * d;
  let sum = 0;
  let sign = 1;
  let prev = 0;
  for (let j = 1; j <= 100; j++) {
    const term = sign * 2 * Math.exp(-2 * j * j * lambda * lambda);
    sum += term;
    if (Math.abs(term) <= 1e-10 * Math.abs(prev) || Math.abs(term) <= 1e-12 * Math.abs(sum)) return Math.min(1, Math.max(0, sum));
    sign = -sign;
    prev = term;
  }
  return 1;
}

export function psi(refSorted: Float64Array, prodSorted: Float64Array, bins: number): number {
  const n = refSorted.length;
  let edges: number[] = [];
  for (let k = 1; k < bins; k++) {
    edges.push(refSorted[Math.min(n - 1, Math.floor((k * n) / bins))] as number);
  }
  edges = Array.from(new Set(edges)).sort((a, b) => a - b);
  if (edges.length === 0) edges = [refSorted[0] as number];

  const binOf = (x: number): number => {
    let lo = 0;
    let hi = edges.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if ((edges[mid] as number) >= x) hi = mid;
      else lo = mid + 1;
    }
    return lo;
  };

  const expected = new Float64Array(edges.length + 1);
  const actual = new Float64Array(edges.length + 1);
  for (let i = 0; i < refSorted.length; i++) expected[binOf(refSorted[i] as number)] = (expected[binOf(refSorted[i] as number)] as number) + 1;
  for (let i = 0; i < prodSorted.length; i++) actual[binOf(prodSorted[i] as number)] = (actual[binOf(prodSorted[i] as number)] as number) + 1;

  const eps = 1e-6;
  let total = 0;
  for (let b = 0; b < expected.length; b++) {
    const e = Math.max((expected[b] as number) / refSorted.length, eps);
    const a = Math.max((actual[b] as number) / prodSorted.length, eps);
    total += (a - e) * Math.log(a / e);
  }
  return Math.max(0, total);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function subsample(vectors: readonly ArrayLike<number>[], max: number): Float64Array[] {
  const step = Math.max(1, Math.ceil(vectors.length / max));
  const out: Float64Array[] = [];
  for (let i = 0; i < vectors.length && out.length < max; i += step) {
    const v = vectors[i] as ArrayLike<number>;
    const f = new Float64Array(v.length);
    for (let k = 0; k < v.length; k++) {
      const x = v[k] as number;
      if (!Number.isFinite(x)) throw new DriftInputError("embedding con valor no finito");
      f[k] = x;
    }
    out.push(f);
  }
  return out;
}

function mmd2Unbiased(K: Float64Array, N: number, isX: Uint8Array, nx: number, ny: number): number {
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (let i = 0; i < N; i++) {
    const ri = i * N;
    const xi = isX[i] === 1;
    for (let j = 0; j < N; j++) {
      if (i === j) continue;
      const k = K[ri + j] as number;
      const xj = isX[j] === 1;
      if (xi && xj) xx += k;
      else if (!xi && !xj) yy += k;
      else if (xi && !xj) xy += k;
    }
  }
  return xx / (nx * (nx - 1)) + yy / (ny * (ny - 1)) - (2 * xy) / (nx * ny);
}

export function mmd(
  refEmb: readonly ArrayLike<number>[],
  prodEmb: readonly ArrayLike<number>[],
  maxSamples: number,
  permutations: number,
  seed: number,
): { mmd2: number; distance: number; pValue: number } {
  const X = subsample(refEmb, maxSamples);
  const Y = subsample(prodEmb, maxSamples);
  const nx = X.length;
  const ny = Y.length;
  if (nx < 2 || ny < 2) throw new DriftInputError("MMD requiere al menos 2 embeddings por muestra");
  const dim = (X[0] as Float64Array).length;
  if (dim === 0 || [...X, ...Y].some((v) => v.length !== dim)) throw new DriftInputError("dimensiones de embedding inconsistentes");

  const pooled = [...X, ...Y];
  const N = pooled.length;
  const D2 = new Float64Array(N * N);
  const positives: number[] = [];
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      let s = 0;
      const a = pooled[i] as Float64Array;
      const b = pooled[j] as Float64Array;
      for (let k = 0; k < dim; k++) {
        const diff = (a[k] as number) - (b[k] as number);
        s += diff * diff;
      }
      D2[i * N + j] = s;
      D2[j * N + i] = s;
      if (s > 0) positives.push(s);
    }
  }
  positives.sort((p, q) => p - q);
  const median = positives.length > 0 ? (positives[Math.floor(positives.length / 2)] as number) : 1;
  const denom = 2 * median;
  const K = new Float64Array(N * N);
  for (let i = 0; i < N * N; i++) K[i] = Math.exp(-(D2[i] as number) / denom);

  const labels = new Uint8Array(N);
  for (let i = 0; i < nx; i++) labels[i] = 1;
  const observed = mmd2Unbiased(K, N, labels, nx, ny);

  const rand = mulberry32(seed);
  const perm = new Uint8Array(labels);
  let ge = 0;
  for (let p = 0; p < permutations; p++) {
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = perm[i] as number;
      perm[i] = perm[j] as number;
      perm[j] = t;
    }
    if (mmd2Unbiased(K, N, perm, nx, ny) >= observed) ge++;
  }
  return { mmd2: observed, distance: Math.sqrt(Math.max(0, observed)), pValue: (1 + ge) / (1 + permutations) };
}

export function evaluateDrift(input: DriftInput, options: DriftOptions = {}): DriftReport {
  const bins = options.psiBins ?? 10;
  const psiThreshold = options.psiThreshold ?? 0.25;
  const ksAlpha = options.ksAlpha ?? 0.01;
  const minSamples = options.minSamples ?? 30;
  const mmdMax = options.mmdMaxSamples ?? 200;
  const perms = options.mmdPermutations ?? 200;
  const seed = options.seed ?? 20260101;

  if (bins < 2) throw new DriftInputError("psiBins debe ser >= 2");
  const ref = toSorted(input.referenceScalars, "reference");
  const prod = toSorted(input.productionScalars, "production");
  if (ref.length < 2 || prod.length < 2) throw new DriftInputError("se requieren al menos 2 muestras por serie");

  const d = ksStatistic(ref, prod);
  const p = ksPValue(d, ref.length, prod.length);
  const psiScore = psi(ref, prod, bins);

  let mmd2 = 0;
  let mmdDistance = 0;
  let mmdP: number | null = null;
  const reasons: string[] = [];
  if (input.referenceEmbeddings && input.productionEmbeddings && input.referenceEmbeddings.length > 1 && input.productionEmbeddings.length > 1) {
    const r = mmd(input.referenceEmbeddings, input.productionEmbeddings, mmdMax, perms, seed);
    mmd2 = r.mmd2;
    mmdDistance = r.distance;
    mmdP = r.pValue;
    if (r.pValue < ksAlpha) reasons.push("MMD_SIGNIFICANT");
  }

  const psiCritical = psiScore > psiThreshold;
  const ksCritical = p < ksAlpha;

  // La insuficiencia de muestra precede a CRITICAL: por debajo de minSamples la
  // conclusión es UNKNOWN (la política también deniega fail-closed), no una
  // detección estadística presentada como definitiva.
  let status: DriftStatus;
  if (prod.length < minSamples || ref.length < minSamples) {
    status = "UNKNOWN";
    reasons.push("INSUFFICIENT_SAMPLES");
  } else {
    if (psiCritical) reasons.push("PSI_ABOVE_THRESHOLD");
    if (ksCritical) reasons.push("KS_P_BELOW_ALPHA");
    status = psiCritical || ksCritical ? "CRITICAL" : "OK";
  }

  return {
    ksStatistic: d,
    ksPValue: p,
    psi: psiScore,
    mmd2,
    mmdDistance,
    mmdPValue: mmdP,
    sampleSize: prod.length,
    referenceSize: ref.length,
    status,
    driftDetected: status === "CRITICAL",
    reasons,
  };
}
