/**
 * Display labels derived from scheduler state. They never change scheduling.
 * Kept apart from scheduler.ts so the browser can use them without loading FSRS.
 */
import type { ReviewItem, SchedulerState } from "../../schema/progress.ts";

/** Interval (in days) at which an item is shown as "Mastered". */
export const MASTERED_INTERVAL_DAYS = 21;

/** Lapses at which a concept is flagged "weak". */
export const WEAK_LAPSES = 3;

/** "Mastered" is a label for review items whose interval is 21 days or more. */
export function isMastered(item: SchedulerState): boolean {
  return item.state === "review" && item.scheduledDays >= MASTERED_INTERVAL_DAYS;
}

export function isWeak(item: SchedulerState): boolean {
  return item.lapses >= WEAK_LAPSES;
}

export function isDue(item: SchedulerState, now: Date): boolean {
  return new Date(item.due).getTime() <= now.getTime();
}

/** Sidebar / filter status of a concept (PRD: new, learning, review, mastered). */
export type ConceptStatus = "new" | "learning" | "review" | "mastered";

export function conceptStatus(item: ReviewItem | undefined): ConceptStatus {
  if (!item) return "new";
  const state = item.fsrsState.state;
  if (state === "review") return isMastered(item.fsrsState) ? "mastered" : "review";
  return "learning";
}
