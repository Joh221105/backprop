/**
 * Progress service: the only place that turns learner actions into progress
 * writes. The HTTP layer is a thin wrapper around it, and tests drive it
 * directly with an in-memory store and a controllable clock.
 *
 * Rules (PRD: Spaced repetition, "Entry into the queue"):
 *   - Answers always record an Attempt.
 *   - An answer for an item that is already scheduled updates its schedule.
 *   - Completing a lesson schedules its concepts. A concept rated in this
 *     lesson's quick check or end-of-lesson check gets that FIRST rating as
 *     its first review, at the time it was given.
 *   - "Add to reviews" schedules a concept as new (due now).
 *   - A compare pair becomes its own item once both its concepts are scheduled.
 */
import { randomUUID } from "node:crypto";
import type { ContentBundle } from "../core/content/bundle.ts";
import { writtenComparePairs } from "../core/content/lookup.ts";
import { userConceptFlashcards, userConceptId } from "../core/content/user-concepts.ts";
import { countByStudyDay, startOfStudyDay } from "../core/review/day.ts";
import { addPromptUse } from "../core/review/prompts.ts";
import type { AutoResult } from "../core/review/rating.ts";
import { createScheduler, type Scheduler } from "../core/srs/scheduler.ts";
import type { ProgressStore } from "../progress/store.ts";
import {
  type Attempt,
  type AttemptContext,
  type Flag,
  type LessonProgress,
  type ProgressExport,
  type Rating,
  type ReviewItem,
  type Settings,
  UserConcept,
} from "../schema/progress.ts";
import type { Clock } from "./clock.ts";

export interface ProgressSnapshot {
  now: string;
  settings: Settings;
  reviewItems: ReviewItem[];
  lessons: LessonProgress[];
  today: { newDone: number; reviewsDone: number };
  /** Share of reviews of mature items (state Review) in the last 30 days not rated Again. Null if none. */
  retention30d: number | null;
  /** Answers given per study day over the last 90 days, for the activity heatmap. */
  activity: Record<string, number>;
  /** Present only in development mode. */
  dev: { clockOffsetDays: number } | null;
  /** Concepts the learner added themselves. */
  userConcepts: UserConcept[];
  flags: Flag[];
}

/** What the learner types in the Add a term form. */
export interface NewTermInput {
  term: string;
  definition: string;
  aliases?: string[];
  moduleId?: string | null;
  analogy?: string;
  notes?: string;
  related?: string[];
}

export interface AnswerInput {
  /** The flashcard or question that was answered. */
  promptId: string;
  /** The concept the answer is about. */
  conceptId: string;
  /** The review item being reviewed; defaults to the concept. Compare cards pass the pair id. */
  itemId?: string;
  context: AttemptContext;
  response: unknown;
  autoResult: AutoResult | null;
  rating: Rating;
}

export interface AnswerResult {
  attempt: Attempt;
  /** The item after scheduling, or null if this answer changed no schedule. */
  item: ReviewItem | null;
}

export interface CompleteLessonResult {
  progress: LessonProgress;
  /** Items created by this completion (concepts and compare pairs). */
  created: ReviewItem[];
}

export class ServiceError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export interface ProgressServiceOptions {
  store: ProgressStore;
  content: ContentBundle;
  clock: Clock;
  /** Expose the dev clock in snapshots. */
  devMode?: boolean;
}

export interface ProgressService {
  snapshot(): ProgressSnapshot;
  recordAnswer(input: AnswerInput): AnswerResult;
  completeLesson(lessonId: string, score: number): CompleteLessonResult;
  addToReviews(conceptId: string): ReviewItem;
  updateSettings(patch: Partial<Settings>): Promise<Settings>;
  setClockOffsetDays(days: number): void;
  addUserConcept(input: NewTermInput): UserConcept;
  deleteUserConcept(id: string): void;
  flag(targetId: string, reason: string): Flag;
  setFlagResolved(id: string, resolved: boolean): Flag;
  exportAll(): ProgressExport;
  importAll(data: unknown): Promise<void>;
  resetProgress(): void;
}

export async function createProgressService(options: ProgressServiceOptions): Promise<ProgressService> {
  const { store, content, clock } = options;
  let scheduler: Scheduler = await createScheduler({ targetRetention: store.getSettings().targetRetention });

  const contentPromptIds = new Set([...content.flashcards.map((f) => f.id), ...content.questions.map((q) => q.id)]);
  /** Flashcards generated for learner-added concepts (they live in the store, not content/). */
  const userCards = () => store.listUserConcepts().flatMap(userConceptFlashcards);
  const isPrompt = (id: string) => contentPromptIds.has(id) || userCards().some((c) => c.id === id);
  const isConcept = (id: string) => !!content.concepts[id] || !!store.getUserConcept(id);
  const promptKind = (id: string) =>
    content.flashcards.find((f) => f.id === id)?.kind ??
    content.questions.find((q) => q.id === id)?.type ??
    userCards().find((c) => c.id === id)?.kind ??
    "unknown";

  /** Apply one rating to an item and return the updated item (not yet saved). */
  function applyRating(item: ReviewItem, rating: Rating, promptId: string, at: Date): ReviewItem {
    const next = scheduler.schedule(item.fsrsState, rating, at);
    return {
      ...item,
      fsrsState: next,
      due: next.due,
      lastReviewed: at.toISOString(),
      lapses: next.lapses,
      promptHistory: addPromptUse(item.promptHistory, { promptId, promptKind: promptKind(promptId), at: at.toISOString() }),
    };
  }

  function newReviewItem(itemId: string, at: Date): ReviewItem {
    const state = scheduler.newItem(itemId, at);
    return { itemId, fsrsState: state, due: state.due, lastReviewed: null, lapses: 0, promptHistory: [] };
  }

  /** Create compare-pair items whose two concepts are now both scheduled. Returns the new items. */
  function createReadyComparePairs(at: Date): ReviewItem[] {
    const created: ReviewItem[] = [];
    for (const { itemId, pair } of writtenComparePairs(content)) {
      if (store.getReviewItem(itemId)) continue;
      if (!store.getReviewItem(pair[0]) || !store.getReviewItem(pair[1])) continue;
      const item = newReviewItem(itemId, at);
      store.putReviewItem(item);
      created.push(item);
    }
    return created;
  }

  return {
    snapshot() {
      const now = clock.now();
      const dayStart = startOfStudyDay(now);
      const todays = store.listAttempts({ since: dayStart });
      const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000);
      const matureReviews = store.listAttempts({ since: monthAgo }).filter((a) => a.stateBefore === "review");
      const ninetyDaysAgo = new Date(dayStart.getTime() - 89 * 24 * 3600 * 1000);
      const activity = countByStudyDay(store.listAttempts({ since: ninetyDaysAgo }).map((a) => a.timestamp));
      return {
        now: now.toISOString(),
        settings: store.getSettings(),
        reviewItems: store.listReviewItems(),
        lessons: store.listLessonProgress(),
        today: {
          newDone: todays.filter((a) => a.stateBefore === "new").length,
          reviewsDone: todays.filter((a) => a.stateBefore !== null && a.stateBefore !== "new").length,
        },
        retention30d: matureReviews.length
          ? matureReviews.filter((a) => a.ratingGiven !== "again").length / matureReviews.length
          : null,
        activity,
        dev: options.devMode ? { clockOffsetDays: clock.offsetDays() } : null,
        userConcepts: store.listUserConcepts(),
        flags: store.listFlags(),
      };
    },

    recordAnswer(input) {
      if (!isPrompt(input.promptId)) throw new ServiceError(`Unknown prompt "${input.promptId}".`, 404);
      const now = clock.now();
      const itemId = input.itemId ?? input.conceptId;

      return store.transaction(() => {
        const existing = store.getReviewItem(itemId);
        const item = existing ? applyRating(existing, input.rating, input.promptId, now) : null;
        if (item) store.putReviewItem(item);

        const attempt: Attempt = {
          id: randomUUID(),
          questionOrCardId: input.promptId,
          conceptId: input.conceptId,
          itemId,
          timestamp: now.toISOString(),
          response: input.response,
          autoResult: input.autoResult,
          ratingGiven: input.rating,
          context: input.context,
          stateBefore: existing ? existing.fsrsState.state : null,
        };
        store.addAttempt(attempt);
        return { attempt, item };
      });
    },

    completeLesson(lessonId, score) {
      const lesson = content.lessons.find((l) => l.id === lessonId);
      if (!lesson) throw new ServiceError(`Unknown lesson "${lessonId}".`, 404);
      if (!(score >= 0 && score <= 1)) throw new ServiceError("score must be between 0 and 1.");
      const now = clock.now();

      return store.transaction(() => {
        const previous = store.getLessonProgress(lessonId);
        const progress: LessonProgress = {
          lessonId,
          completedAt: previous?.completedAt ?? now.toISOString(),
          lastScore: score,
          timesCompleted: (previous?.timesCompleted ?? 0) + 1,
        };
        store.putLessonProgress(progress);

        const created: ReviewItem[] = [];
        for (const conceptId of lesson.conceptIds) {
          if (store.getReviewItem(conceptId)) continue;
          // The first rating given in this lesson (quick check or end-of-lesson check)
          // becomes the first review, at the moment it was given.
          const first = store
            .listAttempts({ conceptId })
            .find(
              (a) =>
                a.stateBefore === null &&
                (a.context === "quick-check" || a.context === "lesson-check") &&
                (a.itemId === null || a.itemId === conceptId),
            );
          const at = first ? new Date(first.timestamp) : now;
          let item = newReviewItem(conceptId, at);
          if (first) item = applyRating(item, first.ratingGiven, first.questionOrCardId, at);
          store.putReviewItem(item);
          created.push(item);
        }
        created.push(...createReadyComparePairs(now));
        return { progress, created };
      });
    },

    addToReviews(conceptId) {
      if (!isConcept(conceptId)) throw new ServiceError(`Unknown concept "${conceptId}".`, 404);
      const now = clock.now();
      return store.transaction(() => {
        const existing = store.getReviewItem(conceptId);
        if (existing) return existing;
        const item = newReviewItem(conceptId, now);
        store.putReviewItem(item);
        createReadyComparePairs(now);
        return item;
      });
    },

    async updateSettings(patch) {
      const before = store.getSettings();
      const next = store.updateSettings(patch);
      if (next.targetRetention !== before.targetRetention) {
        scheduler = await createScheduler({ targetRetention: next.targetRetention });
      }
      return next;
    },

    addUserConcept(input) {
      const term = input.term.trim();
      const definition = input.definition.trim();
      if (!term || !definition) throw new ServiceError("A term and a definition are required.");
      if (input.moduleId && !content.modules.some((m) => m.id === input.moduleId)) {
        throw new ServiceError(`Unknown module "${input.moduleId}".`);
      }
      const related = [...new Set(input.related ?? [])];
      const unknown = related.filter((id) => !isConcept(id));
      if (unknown.length) throw new ServiceError(`Unknown related concept(s): ${unknown.join(", ")}.`);

      // A unique id: user-<slug>, then user-<slug>-2, -3... if taken.
      const base = userConceptId(term);
      let id = base;
      for (let n = 2; isConcept(id) || content.plannedModuleOf[id]; n++) id = `${base}-${n}`;

      const now = clock.now();
      const concept = UserConcept.parse({
        id,
        term,
        definition,
        aliases: (input.aliases ?? []).map((a) => a.trim()).filter(Boolean),
        moduleId: input.moduleId ?? null,
        analogy: input.analogy?.trim() ?? "",
        notes: input.notes?.trim() ?? "",
        related,
        source: "user-added",
        createdAt: now.toISOString(),
      });
      store.transaction(() => {
        store.putUserConcept(concept);
        // PRD: the concept enters the review queue immediately.
        store.putReviewItem(newReviewItem(id, now));
      });
      return concept;
    },

    deleteUserConcept(id) {
      if (!store.getUserConcept(id)) throw new ServiceError(`Unknown learner-added concept "${id}".`, 404);
      store.transaction(() => {
        store.deleteUserConcept(id);
        store.deleteReviewItem(id);
      });
    },

    flag(targetId, reason) {
      if (!isPrompt(targetId) && !isConcept(targetId)) throw new ServiceError(`Unknown question, card or concept "${targetId}".`, 404);
      const flag: Flag = {
        id: randomUUID(),
        targetId,
        reason: reason.trim(),
        createdAt: clock.now().toISOString(),
        resolved: false,
      };
      store.addFlag(flag);
      return flag;
    },

    setFlagResolved(id, resolved) {
      const flag = store.getFlag(id);
      if (!flag) throw new ServiceError(`Unknown flag "${id}".`, 404);
      const next = { ...flag, resolved };
      store.putFlag(next);
      return next;
    },

    exportAll() {
      return store.exportAll(clock.now());
    },

    async importAll(data) {
      store.importAll(data);
      // The imported settings may change the target retention.
      scheduler = await createScheduler({ targetRetention: store.getSettings().targetRetention });
    },

    resetProgress() {
      const now = clock.now();
      store.resetProgress();
      // Learner-added concepts are kept, and go back into the queue as new.
      store.transaction(() => {
        for (const c of store.listUserConcepts()) store.putReviewItem(newReviewItem(c.id, now));
      });
    },

    setClockOffsetDays(days) {
      if (!options.devMode) throw new ServiceError("Time travel is only available in development mode.", 403);
      clock.setOffsetDays(days);
    },
  };
}
