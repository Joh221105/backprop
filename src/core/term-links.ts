/**
 * Term linking (PRD: Navigation): every term mentioned inside explanation
 * text links to its own concept page.
 *
 * buildTermMatcher() compiles all written concepts' terms and aliases into
 * regular expressions (longest first, whole words). splitByTerms() cuts a
 * text into plain and linked segments. The markdown renderer applies it to
 * text nodes only, never inside code, math or links.
 *
 * Case: most names match case-insensitively ("Dot product" links "dot
 * product"). Single-word names written with two or more capitals, such as
 * acronyms ("CLIP", "IoU", "LoRA", "ResNet"), match only with the exact
 * capitalization, so the verb "clip" never links to CLIP, and "LoRA" and
 * "LoRa" each link to their own page.
 */
import type { ContentBundle } from "./content/bundle.ts";

export interface TermMatcher {
  /** Names that match regardless of case. Null if there are none. */
  insensitive: RegExp | null;
  /** Acronym-style names that match only with exact capitalization. */
  sensitive: RegExp | null;
  /** lowercased name -> concept id (case-insensitive names) */
  conceptOf: Map<string, string>;
  /** exact name -> concept id (case-sensitive names) */
  exactConceptOf: Map<string, string>;
}

export type Segment = { text: string; conceptId?: string };

/** Very short aliases (e.g. "dims") are skipped unless they are a concept's main term. */
const MIN_ALIAS_LENGTH = 3;

/** One word with two or more capital letters: an acronym or a stylized name. */
export function isCaseSensitiveName(name: string): boolean {
  return !/\s/.test(name) && (name.match(/\p{Lu}/gu)?.length ?? 0) >= 2;
}

export function buildTermMatcher(bundle: Pick<ContentBundle, "concepts" | "conceptOrder">): TermMatcher {
  const conceptOf = new Map<string, string>();
  const exactConceptOf = new Map<string, string>();
  /** Record a name; a name claimed by two different concepts is ambiguous and dropped. */
  const claim = (map: Map<string, string>, key: string, id: string) => {
    if (map.has(key) && map.get(key) !== id) map.set(key, "");
    else map.set(key, id);
  };

  for (const id of bundle.conceptOrder) {
    const concept = bundle.concepts[id];
    if (!concept) continue;
    const names = [concept.term, ...concept.aliases.filter((a) => a.length >= MIN_ALIAS_LENGTH)];
    for (const name of names) {
      if (isCaseSensitiveName(name)) claim(exactConceptOf, name, id);
      else claim(conceptOf, name.toLowerCase(), id);
    }
  }
  for (const map of [conceptOf, exactConceptOf]) {
    for (const [key, id] of map) if (!id) map.delete(key);
  }

  return {
    insensitive: compile([...conceptOf.keys()], "giu"),
    sensitive: compile([...exactConceptOf.keys()], "gu"),
    conceptOf,
    exactConceptOf,
  };
}

/** One alternation regex, longest names first, whole words only. */
function compile(names: string[], flags: string): RegExp | null {
  if (names.length === 0) return null;
  const escaped = names.sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Whole words only: no letter or digit directly before or after the match.
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join("|")})(?![\\p{L}\\p{N}])`, flags);
}

/**
 * Split text into segments, linking the first mention of each concept.
 * `alreadyLinked` is shared across a whole field so each concept links once;
 * `skip` holds concepts that must not link (e.g. the page's own concept).
 */
export function splitByTerms(
  text: string,
  matcher: TermMatcher,
  alreadyLinked: Set<string>,
  skip: ReadonlySet<string> = new Set(),
): Segment[] {
  // Gather candidate matches from both regexes, then take them left to right,
  // preferring the longer match when two start at the same place.
  const candidates: Array<{ start: number; end: number; conceptId: string }> = [];
  if (matcher.insensitive) {
    for (const m of text.matchAll(matcher.insensitive)) {
      const id = matcher.conceptOf.get(m[0].toLowerCase());
      if (id) candidates.push({ start: m.index, end: m.index + m[0].length, conceptId: id });
    }
  }
  if (matcher.sensitive) {
    for (const m of text.matchAll(matcher.sensitive)) {
      const id = matcher.exactConceptOf.get(m[0]);
      if (id) candidates.push({ start: m.index, end: m.index + m[0].length, conceptId: id });
    }
  }
  if (candidates.length === 0) return [{ text }];
  candidates.sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: Segment[] = [];
  let last = 0;
  for (const c of candidates) {
    if (c.start < last) continue; // overlaps a match already taken
    if (skip.has(c.conceptId) || alreadyLinked.has(c.conceptId)) continue;
    if (c.start > last) segments.push({ text: text.slice(last, c.start) });
    segments.push({ text: text.slice(c.start, c.end), conceptId: c.conceptId });
    alreadyLinked.add(c.conceptId);
    last = c.end;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments.length ? segments : [{ text }];
}
