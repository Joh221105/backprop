/**
 * Learner-added concepts (PRD: Add a term). They live in the progress store,
 * not in content/, and are merged into the content bundle at runtime so the
 * rest of the app (reviews, flashcards, search, concept pages) treats them
 * like any other concept.
 *
 * Each one gets two generated flashcards: term -> meaning and meaning -> term.
 */
import type { Flashcard } from "../../schema/content.ts";
import type { UserConcept } from "../../schema/progress.ts";
import type { BundleConcept, ContentBundle } from "./bundle.ts";

/** Ids of learner-added concepts start with this, so they never clash with content ids. */
export const USER_ID_PREFIX = "user-";

/** A stable id from a term: "Flash Attention 3" -> "user-flash-attention-3". */
export function userConceptId(term: string): string {
  const slug = term
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${USER_ID_PREFIX}${slug || "term"}`;
}

export function isUserConceptId(id: string): boolean {
  return id.startsWith(USER_ID_PREFIX);
}

/** The two flashcards generated for a learner-added concept. */
export function userConceptFlashcards(c: UserConcept): Flashcard[] {
  const back = c.analogy ? `${c.definition}\n\n*Analogy:* ${c.analogy}` : c.definition;
  return [
    { id: `${c.id}-t2m`, kind: "term_to_meaning", conceptId: c.id, front: c.term, back },
    { id: `${c.id}-m2t`, kind: "meaning_to_term", conceptId: c.id, front: `_____: ${c.definition}`, back: c.term },
  ];
}

/** True when a learner-added concept still lacks the content a full concept page needs. */
export function needsAuthoring(c: UserConcept): boolean {
  return !c.analogy || !c.deepExplanation || !c.example;
}

/** A copy of the bundle with learner-added concepts and their flashcards appended. */
export function withUserConcepts(bundle: ContentBundle, userConcepts: readonly UserConcept[]): ContentBundle {
  if (userConcepts.length === 0) return bundle;
  const concepts: Record<string, BundleConcept> = { ...bundle.concepts };
  const conceptOrder = [...bundle.conceptOrder];
  const flashcards = [...bundle.flashcards];

  for (const uc of userConcepts) {
    const mod = uc.moduleId ? bundle.modules.find((m) => m.id === uc.moduleId) : undefined;
    concepts[uc.id] = {
      ...uc,
      lessonId: null,
      moduleId: mod?.id ?? "",
      partId: mod?.partId ?? "",
      position: conceptOrder.length,
      notesOriginal: uc.notes || null,
      notesCorrection: null,
    };
    conceptOrder.push(uc.id);
    flashcards.push(...userConceptFlashcards(uc));
  }
  return { ...bundle, concepts, conceptOrder, flashcards };
}
