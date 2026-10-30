/** Small text helpers shared by the validator and (later) answer matching. */

/**
 * Normalize a term for comparison: lowercase, drop punctuation and hyphens,
 * collapse whitespace. "Intersection-over-Union" and "intersection over union"
 * both become "intersection over union".
 */
export function normalizeTerm(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents (é -> e)
    .replace(/[-_/]/g, " ") // hyphens and slashes separate words
    .replace(/[^\p{L}\p{N}\s]/gu, "") // drop remaining punctuation
    .replace(/\s+/g, " ")
    .trim();
}
