/**
 * Read-only helpers over a ContentBundle: prompts per concept, lessons per
 * concept, compare pairs. Pure functions, usable in the browser and server.
 */
import type { Flashcard, Question } from "../../schema/content.ts";
import type { ContentBundle } from "./bundle.ts";

/** A thing that can be shown to review a concept: a flashcard or a question. */
export type Prompt =
  | { source: "flashcard"; id: string; kind: Flashcard["kind"]; card: Flashcard }
  | { source: "question"; id: string; kind: Question["type"]; question: Question };

/** Question types the app can show and grade. */
export const SUPPORTED_QUESTION_TYPES: ReadonlySet<Question["type"]> = new Set([
  "mcq",
  "scenario",
  "recall_term",
  "recall_definition",
  "explain",
]);

/** Id of the review item for a confusable pair: "compare:<a>+<b>" with ids sorted. */
export function comparePairId(a: string, b: string): string {
  return `compare:${[a, b].sort().join("+")}`;
}

/** The two concept ids of a compare-pair item id, or null for a concept item. */
export function parseComparePairId(itemId: string): [string, string] | null {
  if (!itemId.startsWith("compare:")) return null;
  const [a, b] = itemId.slice("compare:".length).split("+");
  return a && b ? [a, b] : null;
}

/** Every prompt that can review this item (a concept id or a compare-pair id). */
export function promptsForItem(bundle: ContentBundle, itemId: string): Prompt[] {
  const pair = parseComparePairId(itemId);
  if (pair) {
    return bundle.flashcards
      .filter((f) => f.kind === "compare" && comparePairId(f.pairIds[0], f.pairIds[1]) === itemId)
      .map((card) => ({ source: "flashcard", id: card.id, kind: card.kind, card }));
  }
  const cards: Prompt[] = bundle.flashcards
    .filter((f) => f.kind !== "compare" && f.conceptId === itemId)
    .map((card) => ({ source: "flashcard", id: card.id, kind: card.kind, card }));
  const questions: Prompt[] = bundle.questions
    .filter((q) => q.conceptIds.includes(itemId) && SUPPORTED_QUESTION_TYPES.has(q.type))
    .map((question) => ({ source: "question", id: question.id, kind: question.type, question }));
  return [...cards, ...questions];
}

/**
 * Can this review item be shown? False when content changed and its concept
 * (or one side of a compare pair) no longer exists. Such items stay in the
 * progress store untouched, so nothing is lost if the concept comes back.
 */
export function isReviewable(bundle: ContentBundle, itemId: string): boolean {
  const pair = parseComparePairId(itemId);
  if (pair) return !!bundle.concepts[pair[0]] && !!bundle.concepts[pair[1]];
  return !!bundle.concepts[itemId];
}

/** The concept a card or question mainly belongs to (first concept for multi-concept questions). */
export function conceptOfPrompt(prompt: Prompt): string {
  if (prompt.source === "question") return prompt.question.conceptIds[0]!;
  return prompt.card.kind === "compare" ? prompt.card.pairIds[0] : prompt.card.conceptId;
}

/** The lesson that teaches a concept, or undefined if the concept isn't written. */
export function lessonOfConcept(bundle: ContentBundle, conceptId: string): string | undefined {
  return bundle.concepts[conceptId]?.lessonId ?? undefined;
}

/** The lesson an item belongs to, for interleaving. Compare pairs use their first written concept. */
export function lessonOfItem(bundle: ContentBundle, itemId: string): string | undefined {
  const pair = parseComparePairId(itemId);
  if (!pair) return lessonOfConcept(bundle, itemId);
  return lessonOfConcept(bundle, pair[0]) ?? lessonOfConcept(bundle, pair[1]);
}

/** Compare pairs (as item ids) where both concepts are written. */
export function writtenComparePairs(bundle: ContentBundle): Array<{ itemId: string; pair: [string, string] }> {
  const seen = new Map<string, [string, string]>();
  for (const card of bundle.flashcards) {
    if (card.kind !== "compare") continue;
    const [a, b] = card.pairIds;
    if (bundle.concepts[a] && bundle.concepts[b]) seen.set(comparePairId(a, b), [a, b]);
  }
  return [...seen].map(([itemId, pair]) => ({ itemId, pair }));
}
