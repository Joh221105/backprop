/**
 * Glossary search (PRD: Glossary search): instant, typo-tolerant search
 * across terms, aliases and definitions.
 *
 * Scoring, best first: exact term > term starts with query > a word starts
 * with the query > term contains query > close typo in a term word >
 * definition contains query. A few hundred concepts make a linear scan far
 * faster than the 100 ms budget, so there is no index structure.
 */
import { editDistance } from "./matching.ts";
import { normalizeTerm } from "./text.ts";

export interface SearchEntry {
  id: string;
  term: string;
  aliases: readonly string[];
  definition: string;
}

export interface SearchHit {
  id: string;
  score: number;
  /** What matched, e.g. the alias "IoU" or "definition". */
  matchedOn: string;
}

interface Prepared {
  id: string;
  names: Array<{ original: string; normal: string; words: string[] }>;
  definition: string;
}

export interface SearchIndex {
  entries: Prepared[];
}

export function buildSearchIndex(entries: readonly SearchEntry[]): SearchIndex {
  return {
    entries: entries.map((e) => ({
      id: e.id,
      names: [e.term, ...e.aliases].map((original) => {
        const normal = normalizeTerm(original);
        return { original, normal, words: normal.split(" ") };
      }),
      definition: normalizeTerm(e.definition),
    })),
  };
}

export function search(index: SearchIndex, query: string, limit = 50): SearchHit[] {
  const q = normalizeTerm(query);
  if (!q) return [];
  const typoLimit = allowedTypos(q);
  const queryWords = q.split(" ");
  const hits: SearchHit[] = [];

  for (const entry of index.entries) {
    let best: SearchHit | null = null;
    const consider = (score: number, matchedOn: string) => {
      if (!best || score > best.score) best = { id: entry.id, score, matchedOn };
    };

    entry.names.forEach((name, i) => {
      // The main term (i = 0) slightly outranks aliases at the same level.
      const bonus = i === 0 ? 1 : 0;
      if (name.normal === q) consider(100 + bonus, name.original);
      else if (name.normal.startsWith(q)) consider(80 + bonus, name.original);
      else if (name.words.some((w) => w.startsWith(q))) consider(70 + bonus, name.original);
      else if (name.normal.includes(q)) consider(60 + bonus, name.original);
      else if (typoLimit > 0) {
        // Typo tolerance: the query is close to the whole name or to one of its words.
        const targets = [name.normal, ...name.words];
        const closest = Math.min(...targets.map((t) => editDistance(q, t, typoLimit)));
        if (closest <= typoLimit) {
          consider(50 - closest * 5 + bonus, name.original);
          return;
        }
      }
      // Several words: each query word may have its own small typos ("cosin similarty").
      if (queryWords.length > 1) {
        let total = 0;
        const allMatch = queryWords.every((word) => {
          const limit = allowedTypos(word);
          const best = Math.min(...name.words.map((w) => (w.startsWith(word) ? 0 : editDistance(word, w, limit))));
          total += best;
          return best <= limit;
        });
        if (allMatch) consider(45 - total * 3 + bonus, name.original);
      }
    });
    if (!best && entry.definition.includes(q)) consider(20, "definition");
    if (best) hits.push(best);
  }

  return hits.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit);
}

/** Typos tolerated for a query of this length: none under 4 letters, 1 under 8, else 2. */
function allowedTypos(text: string): number {
  return text.length >= 8 ? 2 : text.length >= 4 ? 1 : 0;
}
