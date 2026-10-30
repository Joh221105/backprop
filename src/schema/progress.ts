/**
 * Progress schema: the learner's own data (SRS state, answers, flags,
 * learner-added concepts, settings).
 *
 * Progress is stored in a local SQLite file, completely separate from the
 * read-only content files. It refers to content only by stable string ids,
 * so updating content never touches progress.
 */
import { z } from "zod";
import { Id, conceptShape } from "./content.ts";

// ---------------------------------------------------------------------------
// Scheduler state
// ---------------------------------------------------------------------------

export const ItemState = z.enum(["new", "learning", "review", "relearning"]);
export type ItemState = z.infer<typeof ItemState>;

export const Rating = z.enum(["again", "hard", "good", "easy"]);
export type Rating = z.infer<typeof Rating>;

/**
 * Everything the scheduler needs to know about one item. This is our own
 * shape, not the FSRS library's, so the algorithm can be swapped later.
 * Dates are ISO 8601 strings so the state stores and exports as plain JSON.
 */
export const SchedulerState = z.strictObject({
  state: ItemState,
  due: z.iso.datetime(),
  /** Days until the next review, as scheduled at the last review. Can be fractional. */
  scheduledDays: z.number().min(0),
  reps: z.number().int().min(0),
  /** Times the item was forgotten after reaching Review. 3 or more means "weak". */
  lapses: z.number().int().min(0),
  lastReview: z.iso.datetime().nullable(),
  /**
   * Algorithm-specific memory, treated as opaque by the rest of the app.
   * For FSRS-7: stability, stabilityFast, difficulty, learningStep, scheduleStatus, cardId.
   */
  model: z.record(z.string(), z.union([z.number(), z.string(), z.null()])),
});
export type SchedulerState = z.infer<typeof SchedulerState>;

// ---------------------------------------------------------------------------
// Progress entities (PRD: Content data model)
// ---------------------------------------------------------------------------

/** One prompt shown during a review, for least-recently-used prompt rotation. */
export const PromptUse = z.strictObject({
  /** A flashcard id or question id. */
  promptId: Id,
  /** Flashcard kind or question type, e.g. "recall_term". */
  promptKind: z.string(),
  at: z.iso.datetime(),
});
export type PromptUse = z.infer<typeof PromptUse>;

/** What gets scheduled: a concept, or a confusable pair for compare cards. */
export const ReviewItem = z.strictObject({
  /** A concept id, or "compare:<idA>+<idB>" with the two ids sorted. */
  itemId: z.string().min(1),
  fsrsState: SchedulerState,
  /** Copied out of fsrsState so the database can index and sort by it. */
  due: z.iso.datetime(),
  lastReviewed: z.iso.datetime().nullable(),
  lapses: z.number().int().min(0),
  promptHistory: z.array(PromptUse).default([]),
});
export type ReviewItem = z.infer<typeof ReviewItem>;

export const AttemptContext = z.enum(["quick-check", "lesson-check", "review", "browse"]);
export type AttemptContext = z.infer<typeof AttemptContext>;

/** One answer to one question or flashcard. */
export const Attempt = z.strictObject({
  id: z.string().min(1),
  questionOrCardId: Id,
  conceptId: z.string().min(1),
  /** The review item this answer reviewed: the concept id or a compare-pair id. */
  itemId: z.string().min(1).nullable().default(null),
  timestamp: z.iso.datetime(),
  /** What the learner did: chosen index, typed text, ticked rubric points... */
  response: z.unknown(),
  /** The automatic grade, when there is one. */
  autoResult: z.enum(["correct", "fuzzy", "wrong", "self-graded"]).nullable(),
  /** The rating actually saved, after any learner override. */
  ratingGiven: Rating,
  /** Where the answer was given. */
  context: AttemptContext.default("review"),
  /**
   * The review item's state just before this rating was applied, or null if
   * the rating did not change any schedule (e.g. free browse of an unlearned concept).
   */
  stateBefore: ItemState.nullable().default(null),
});
export type Attempt = z.infer<typeof Attempt>;
/** An Attempt as callers may write it: fields with defaults can be left out. */
export type AttemptInput = z.input<typeof Attempt>;

/** A finished lesson. Completing a lesson makes its concepts schedulable. */
export const LessonProgress = z.strictObject({
  lessonId: Id,
  /** First completion. */
  completedAt: z.iso.datetime(),
  /** Latest end-of-lesson check score, 0 to 1. */
  lastScore: z.number().min(0).max(1),
  timesCompleted: z.number().int().min(1),
});
export type LessonProgress = z.infer<typeof LessonProgress>;

/**
 * A concept the learner added from the app. Same shape as Concept, but only
 * term and definition are required, and the source is always "user-added".
 */
export const UserConcept = z.strictObject({
  ...conceptShape,
  source: z.literal("user-added"),
  // Everything except id, term and definition is optional for a quick add.
  lessonId: Id.nullable().default(null),
  moduleId: Id.nullable().default(null),
  core: z.boolean().default(false),
  difficulty: z.enum(["basic", "hard"]).default("basic"),
  analogy: z.string().default(""),
  analogyLimit: z.string().default(""),
  deepExplanation: z.string().default(""),
  example: z.string().default(""),
  confusions: z.string().default(""),
  /** Free-form notes the learner typed when adding the term. */
  notes: z.string().default(""),
  createdAt: z.iso.datetime(),
});
export type UserConcept = z.infer<typeof UserConcept>;

/** A question or card the learner marked as wrong or confusing. */
export const Flag = z.strictObject({
  id: z.string().min(1),
  targetId: Id,
  reason: z.string().default(""),
  createdAt: z.iso.datetime(),
  resolved: z.boolean().default(false),
});
export type Flag = z.infer<typeof Flag>;

export const Settings = z.strictObject({
  newPerDay: z.number().int().min(0).default(15),
  reviewsPerDay: z.number().int().min(0).default(200),
  targetRetention: z.number().min(0.8).max(0.95).default(0.9),
  theme: z.enum(["light", "dark", "system"]).default("system"),
  /** Multiplier on the base font size. */
  fontScale: z.number().min(0.75).max(2).default(1),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = Settings.parse({});

/**
 * Everything the learner owns, as one JSON file (PRD: Export all progress and
 * user-added concepts as one JSON file. Import restores it).
 */
export const ProgressExport = z.strictObject({
  app: z.literal("backprop"),
  formatVersion: z.literal(1),
  exportedAt: z.iso.datetime(),
  settings: Settings,
  reviewItems: z.array(ReviewItem),
  attempts: z.array(Attempt),
  lessons: z.array(LessonProgress),
  userConcepts: z.array(UserConcept),
  flags: z.array(Flag),
});
export type ProgressExport = z.infer<typeof ProgressExport>;
