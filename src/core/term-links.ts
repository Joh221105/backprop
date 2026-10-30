/**
 * Term linking (PRD: Navigation): every term mentioned inside explanation
 * text links to its own concept page.
 *
 * buildTermMatcher() compiles all written concepts' terms and aliases into
 * one regular expression (longest first, whole words, case-insensitive).
 * splitByTerms() cuts a text into plain and linked segments. The markdown
 * renderer applies it to text nodes only, never inside code, math or links.
 */
import type { ContentBundle } from "./content/bundle.ts";

export interface TermMatcher {
  regex: RegExp | null;
  /** lowercased term or alias -> concept id */
  conceptOf: Map<string, string>;
}

export type Segment = { text: string; conceptId?: string };

/** Very short aliases (e.g. "dims") are skipped unless they are a concept's main term. */
const MIN_ALIAS_LENGTH = 3;

export function buildTermMatcher(bundle: Pick<ContentBundle, "concepts" | "conceptOrder">): TermMatcher {
  const conceptOf = new Map<string, string>();
  for (const id of bundle.conceptOrder) {
    const concept = bundle.concepts[id];
    if (!concept) continue;
    const names = [concept.term, ...concept.aliases.filter((a) => a.length >= MIN_ALIAS_LENGTH)];
    for (const name of names) {
      const key = name.toLowerCase();
      // Colliding terms (same word, several meanings) are ambiguous: don't auto-link them.
      if (conceptOf.has(key) && conceptOf.get(key) !== id) conceptOf.set(key, "");
      else conceptOf.set(key, id);
    }
  }
  for (const [key, id] of conceptOf) if (!id) conceptOf.delete(key);

  const names = [...conceptOf.keys()].sort((a, b) => b.length - a.length);
  if (names.length === 0) return { regex: null, conceptOf };
  const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // Whole words only: no letter or digit directly before or after the match.
  const regex = new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  return { regex, conceptOf };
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
  if (!matcher.regex) return [{ text }];
  const segments: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(matcher.regex)) {
    const conceptId = matcher.conceptOf.get(match[0].toLowerCase());
    if (!conceptId || skip.has(conceptId) || alreadyLinked.has(conceptId)) continue;
    const start = match.index;
    if (start > last) segments.push({ text: text.slice(last, start) });
    segments.push({ text: match[0], conceptId });
    alreadyLinked.add(conceptId);
    last = start + match[0].length;
  }
  if (last < text.length) segments.push({ text: text.slice(last) });
  return segments;
}
