/**
 * Answer matching for typed recall (PRD: Rules for all types).
 *
 * Tolerant matching: case-insensitive, ignoring punctuation and hyphens, with
 * an edit distance of 2 or less for answers over 6 characters. Every alias
 * counts as correct. "IoU" and "intersection over union" both pass.
 */
import type { Rating } from "../schema/progress.ts";
import { normalizeTerm } from "./text.ts";

export type MatchResult =
  | { kind: "exact"; matched: string }
  | { kind: "fuzzy"; matched: string; distance: number }
  | { kind: "wrong" };

/** Fuzzy matching only applies when the expected answer is longer than this. */
export const FUZZY_MIN_LENGTH = 6;
export const FUZZY_MAX_DISTANCE = 2;

/** Compare a typed answer with every accepted answer (term, aliases, extras). */
export function matchTypedAnswer(typed: string, accepted: readonly string[]): MatchResult {
  const answer = normalizeTerm(typed);
  if (!answer) return { kind: "wrong" };
  const candidates = accepted.map((a) => ({ original: a, normal: normalizeTerm(a) })).filter((c) => c.normal);

  const exact = candidates.find((c) => c.normal === answer || squash(c.normal) === squash(answer));
  if (exact) return { kind: "exact", matched: exact.original };

  let best: { original: string; distance: number } | null = null;
  for (const c of candidates) {
    if (c.normal.length <= FUZZY_MIN_LENGTH) continue;
    const distance = editDistance(answer, c.normal, FUZZY_MAX_DISTANCE);
    if (distance <= FUZZY_MAX_DISTANCE && (!best || distance < best.distance)) best = { original: c.original, distance };
  }
  return best ? { kind: "fuzzy", matched: best.original, distance: best.distance } : { kind: "wrong" };
}

/** Spaces don't matter for an exact match: "dot product" equals "dotproduct". */
function squash(text: string): string {
  return text.replace(/\s+/g, "");
}

/**
 * Edit distance: insertions, deletions, substitutions, and swapping two
 * neighbouring letters ("teh" -> "the"), each counting as one edit (the
 * "optimal string alignment" distance). Stops early once every path exceeds
 * `limit` (then returns limit + 1).
 */
export function editDistance(a: string, b: string, limit = Infinity): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = []; // row i - 2, for swaps
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, before[j - 2]! + 1);
      }
      current.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > limit) return limit + 1;
    before = previous;
    previous = current;
  }
  return previous[b.length]!;
}

/**
 * Typed-recall rating (PRD table): exact match is Good; a fuzzy match the
 * learner confirms is Hard; anything else is Again.
 */
export function suggestRecallRating(result: MatchResult, learnerConfirmedFuzzy: boolean): Rating {
  if (result.kind === "exact") return "good";
  if (result.kind === "fuzzy" && learnerConfirmedFuzzy) return "hard";
  return "again";
}

/**
 * Explain-question rating from rubric points ticked (PRD table):
 * 80% or more is Good, 50 to 79% is Hard, under 50% is Again.
 */
export function suggestRubricRating(ticked: number, total: number): Rating {
  if (total <= 0) return "again";
  const share = ticked / total;
  if (share >= 0.8) return "good";
  if (share >= 0.5) return "hard";
  return "again";
}
