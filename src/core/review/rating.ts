/**
 * Suggested ratings per question type (PRD: Knowledge checks table).
 * The learner can always override the suggestion before it is saved.
 */
import type { Rating } from "../../schema/progress.ts";

export type AutoResult = "correct" | "fuzzy" | "wrong" | "self-graded";

/** Multiple choice and scenario: correct on first try is Good, wrong is Again. */
export function suggestChoiceRating(correct: boolean): Rating {
  return correct ? "good" : "again";
}

export const RATINGS: readonly Rating[] = ["again", "hard", "good", "easy"];

export const RATING_LABELS: Record<Rating, string> = {
  again: "Again",
  hard: "Hard",
  good: "Good",
  easy: "Easy",
};
