/**
 * Daily review queue (PRD: Daily review session).
 *
 *   - Overdue items first (due before today began), then items due today.
 *   - Interleaved across modules: never two items from the same lesson back
 *     to back when another choice exists.
 *   - Caps: at most `newPerDay` never-reviewed items and `reviewsPerDay`
 *     other reviews, minus what was already done today.
 *   - When nothing else is left, a learning item due within the next 20
 *     minutes may be shown early, so a short session doesn't stall.
 *
 * Pure function: the caller passes "now" and today's counts.
 */
import type { ReviewItem } from "../../schema/progress.ts";
import { startOfNextStudyDay, startOfStudyDay } from "./day.ts";

export const LEARN_AHEAD_MS = 20 * 60 * 1000;

export interface QueueInput {
  items: ReviewItem[];
  now: Date;
  newPerDay: number;
  reviewsPerDay: number;
  /** Never-reviewed items already introduced today. */
  newDoneToday: number;
  /** Other reviews already done today. */
  reviewsDoneToday: number;
  /** Lesson of each item, for interleaving. Unknown lessons interleave freely. */
  lessonOf: (itemId: string) => string | undefined;
}

export interface QueueResult {
  /** Item ids to review now, in order. */
  queue: string[];
  /** Due items held back by the daily caps. */
  heldBack: number;
  /** When the next item becomes due, if the queue is empty. */
  nextDueAt: string | null;
}

export function buildDailyQueue(input: QueueInput): QueueResult {
  const { items, now } = input;
  const nowMs = now.getTime();
  const dayStartMs = startOfStudyDay(now).getTime();
  const due = (item: ReviewItem) => new Date(item.due).getTime();
  const byDue = (a: ReviewItem, b: ReviewItem) => due(a) - due(b) || a.itemId.localeCompare(b.itemId);

  const isNew = (item: ReviewItem) => item.fsrsState.state === "new";
  const dueNow = items.filter((i) => due(i) <= nowMs);

  const overdue = dueNow.filter((i) => !isNew(i) && due(i) < dayStartMs).sort(byDue);
  const dueToday = dueNow.filter((i) => !isNew(i) && due(i) >= dayStartMs).sort(byDue);
  const fresh = dueNow.filter(isNew).sort(byDue);

  const reviewRoom = Math.max(0, input.reviewsPerDay - input.reviewsDoneToday);
  const newRoom = Math.max(0, input.newPerDay - input.newDoneToday);

  const reviews = [...overdue, ...dueToday];
  const chosenReviews = interleave(reviews, input.lessonOf).slice(0, reviewRoom);
  const chosenNew = interleave(fresh, input.lessonOf).slice(0, newRoom);
  const heldBack = reviews.length - chosenReviews.length + (fresh.length - chosenNew.length);

  let queue = [...chosenReviews, ...chosenNew].map((i) => i.itemId);

  // Learn ahead: if nothing is due, show a (re)learning item that is nearly due.
  if (queue.length === 0 && reviewRoom > 0) {
    const soon = items
      .filter((i) => (i.fsrsState.state === "learning" || i.fsrsState.state === "relearning") && due(i) - nowMs <= LEARN_AHEAD_MS)
      .sort(byDue);
    if (soon[0]) queue = [soon[0].itemId];
  }

  const upcoming = items.filter((i) => due(i) > nowMs).sort(byDue)[0];
  return {
    queue,
    heldBack,
    nextDueAt: queue.length === 0 && upcoming ? upcoming.due : null,
  };
}

/**
 * Reorder so that no two consecutive items share a lesson when avoidable,
 * keeping the original (priority) order as much as possible: at each step,
 * take the earliest remaining item whose lesson differs from the previous one.
 */
export function interleave(items: ReviewItem[], lessonOf: (itemId: string) => string | undefined): ReviewItem[] {
  const remaining = [...items];
  const out: ReviewItem[] = [];
  let previousLesson: string | undefined;
  while (remaining.length > 0) {
    let pick = remaining.findIndex((i) => {
      const lesson = lessonOf(i.itemId);
      return lesson === undefined || lesson !== previousLesson;
    });
    if (pick === -1) pick = 0; // every remaining item is from the same lesson
    const [item] = remaining.splice(pick, 1);
    out.push(item!);
    previousLesson = lessonOf(item!.itemId);
  }
  return out;
}

/** How many items will come due before the end of the current study day (for the dashboard). */
export function countDueToday(items: ReviewItem[], now: Date): number {
  const end = startOfNextStudyDay(now).getTime();
  return items.filter((i) => new Date(i.due).getTime() < end).length;
}
