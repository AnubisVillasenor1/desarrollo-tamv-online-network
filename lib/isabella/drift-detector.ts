/**
 * DriftDetector — per-feature statistical drift for Isabella ML.
 *
 * Implements the Population Stability Index (PSI) and the two-sample
 * Kolmogorov-Smirnov statistic with an asymptotic p-value. A feature is
 * flagged when PSI reaches the threshold (default 0.25) or the KS p-value
 * falls below alpha (default 0.01). These are distribution signals, not a
 * fairness, calibration or safety certification.
 */

export interface DriftAnalysis {
  psiScore: number;
  ksStatistic: number;
  ksPValue: number;
  driftDetected: boolean;
  threshold: number;
  sampleSizeReference: number;
  sampleSizeCurrent: number;
}

function assertSamples(values: number[], label: string): void {
  if (!Array.isArray(values) || values.length === 0) throw new TypeError(`DRIFT_${label}_SAMPLE_EMPTY`);
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    throw new TypeError(`DRIFT_${label}_SAMPLE_INVALID`);
  }
}

export class DriftDetector {
  public static readonly PSI_THRESHOLD = 0.25;
  public static readonly KS_ALPHA = 0.01;

  public static calculatePSI(reference: number[], current: number[], bins = 10): number {
    assertSamples(reference, "REFERENCE");
    assertSamples(current, "CURRENT");
    if (!Number.isInteger(bins) || bins < 2 || bins > 100) throw new TypeError("DRIFT_BINS_INVALID");

    const sorted = [...reference].sort((a, b) => a - b);
    const edges = Array.from(
      { length: bins - 1 },
      (_, index) => sorted[Math.min(sorted.length - 1, Math.floor(((index + 1) * sorted.length) / bins))],
    );
    const refCounts = new Array<number>(bins).fill(0);
    const curCounts = new Array<number>(bins).fill(0);
    const bucket = (value: number): number => {
      let index = 0;
      while (index < edges.length && value > edges[index]) index += 1;
      return Math.min(bins - 1, index);
    };
    for (const value of reference) refCounts[bucket(value)] += 1;
    for (const value of current) curCounts[bucket(value)] += 1;

    let total = 0;
    for (let index = 0; index < bins; index += 1) {
      const expected = (refCounts[index] + 0.5) / (reference.length + bins * 0.5);
      const actual = (curCounts[index] + 0.5) / (current.length + bins * 0.5);
      total += (actual - expected) * Math.log(actual / expected);
    }
    return Math.min(1_000_000, Math.max(0, total));
  }

  public static calculateKS(reference: number[], current: number[]): { statistic: number; pValue: number } {
    assertSamples(reference, "REFERENCE");
    assertSamples(current, "CURRENT");

    const left = [...reference].sort((a, b) => a - b);
    const right = [...current].sort((a, b) => a - b);
    let i = 0;
    let j = 0;
    let distance = 0;
    while (i < left.length || j < right.length) {
      const value = Math.min(i < left.length ? left[i] : Infinity, j < right.length ? right[j] : Infinity);
      while (i < left.length && left[i] <= value) i += 1;
      while (j < right.length && right[j] <= value) j += 1;
      distance = Math.max(distance, Math.abs(i / left.length - j / right.length));
    }
    const statistic = Math.min(1, distance);
    const effective = Math.sqrt((left.length * right.length) / (left.length + right.length));
    const lambda = (effective + 0.12 + 0.11 / Math.max(effective, 1e-9)) * statistic;
    let pValue = 1;
    if (lambda > 0) {
      let sum = 0;
      for (let k = 1; k <= 100; k += 1) {
        const term = Math.exp(-2 * k * k * lambda * lambda);
        sum += (k % 2 ? 1 : -1) * term;
        if (term < 1e-14) break;
      }
      pValue = Math.min(1, Math.max(0, 2 * sum));
    }
    return { statistic, pValue };
  }

  public static analyzeDrift(
    reference: number[],
    current: number[],
    threshold = DriftDetector.PSI_THRESHOLD,
  ): DriftAnalysis {
    if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 10) throw new TypeError("DRIFT_THRESHOLD_INVALID");
    const psiScore = DriftDetector.calculatePSI(reference, current);
    const { statistic, pValue } = DriftDetector.calculateKS(reference, current);
    return {
      psiScore,
      ksStatistic: statistic,
      ksPValue: pValue,
      driftDetected: psiScore >= threshold || pValue < DriftDetector.KS_ALPHA,
      threshold,
      sampleSizeReference: reference.length,
      sampleSizeCurrent: current.length,
    };
  }
}
