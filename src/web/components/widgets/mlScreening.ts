/**
 * Made-up disease-screen scores shared by the threshold and ROC widgets.
 * Matches the Module 7 running example: 1,000 people, 50 sick. Thresholds
 * 0.2 / 0.5 / 0.8 give TP 48 / 40 / 25 and FP 200 / 60 / 10, and AUC ≈ 0.94.
 * Scores are spread evenly inside ten bins of width 0.1; a score counts as
 * positive when score >= threshold.
 */

export const SICK_BINS = [1, 1, 4, 2, 2, 5, 5, 5, 10, 15]; // 50 people
export const HEALTHY_BINS = [400, 350, 70, 40, 30, 25, 15, 10, 7, 3]; // 950 people

const spread = (bins: number[]) =>
  bins.flatMap((n, b) => Array.from({ length: n }, (_, i) => Math.round((b * 0.1 + ((i + 0.5) / n) * 0.1) * 1e9) / 1e9));

export const SICK = spread(SICK_BINS);
export const HEALTHY = spread(HEALTHY_BINS);

export type Counts = { tp: number; fp: number; fn: number; tn: number };

/** Confusion counts at threshold t; `healthyScale` multiplies the healthy group (e.g. 10 for 9,500 healthy). */
export function confusionAt(t: number, healthyScale = 1): Counts {
  const tp = SICK.filter((s) => s >= t).length;
  const fp = HEALTHY.filter((s) => s >= t).length * healthyScale;
  return { tp, fp, fn: SICK.length - tp, tn: HEALTHY.length * healthyScale - fp };
}

export const ratio = (num: number, den: number) => (den === 0 ? null : num / den);
export const precision = (c: Counts) => ratio(c.tp, c.tp + c.fp);
export const recall = (c: Counts) => ratio(c.tp, c.tp + c.fn);
export const fpr = (c: Counts) => ratio(c.fp, c.fp + c.tn);
export const f1 = (c: Counts) => ratio(2 * c.tp, 2 * c.tp + c.fp + c.fn);

/** ROC points (fpr, tpr) for every distinct threshold, from strict to lenient, starting at (0, 0). */
export function rocPoints(): { fpr: number; tpr: number; t: number }[] {
  const thresholds = [...new Set([...SICK, ...HEALTHY])].sort((a, b) => b - a);
  return [{ fpr: 0, tpr: 0, t: Infinity }].concat(
    thresholds.map((t) => {
      const c = confusionAt(t);
      return { fpr: fpr(c)!, tpr: recall(c)!, t };
    }),
  );
}

/** Area under the ROC curve by the trapezoid rule (equals the pairwise ranking AUC, ties counting half). */
export function aucOf(points: { fpr: number; tpr: number }[]): number {
  let area = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    area += ((b.fpr - a.fpr) * (a.tpr + b.tpr)) / 2;
  }
  return area;
}

export const fmtRate = (v: number | null, d = 2) => (v === null ? "undefined" : v.toFixed(d));
