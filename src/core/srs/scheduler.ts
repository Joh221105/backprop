/**
 * Spaced-repetition scheduler.
 *
 * The rest of the app only sees:
 *   scheduler.schedule(item, rating, now) -> next item state
 * so the algorithm can be swapped (e.g. for SM-2) without touching callers.
 *
 * Under the hood this uses FSRS-7 via the maintained `ts-fsrs` library
 * (its DefaultScheduler). Creating a scheduler is async because the library
 * loads its model lazily; after that, schedule() is synchronous and pure:
 * no clock, no randomness, no I/O. "now" is always passed in.
 *
 * State flow (PRD: Item states):
 *   New -> Learning -> Review, and a failed Review ("again") -> Relearning -> Review.
 *
 * FSRS-7 may skip a short step when its model already predicts a longer
 * interval (e.g. a confident "good" on a new item goes straight to Review).
 */
import { DefaultScheduler, Rating as FsrsRating, State as FsrsState } from "ts-fsrs";
import type { ItemState, Rating, SchedulerState } from "../../schema/progress.ts";

export interface SchedulerConfig {
  /** Target probability of remembering an item when it comes due. PRD: 0.8 to 0.95, default 0.9. */
  targetRetention: number;
  /**
   * Spread due dates slightly so concepts learned together don't all come
   * due on the same day. The spread is derived from the item's own state,
   * so schedule() stays deterministic.
   */
  fuzz: boolean;
  /** Short in-session steps for new items. Again re-shows the item after the first step. */
  learningSteps: StepUnit[];
  /** Short steps after a lapse (the model may choose a longer wait). */
  relearningSteps: StepUnit[];
  /** Longest allowed interval, in days. */
  maximumIntervalDays: number;
}

/** A short step such as "10m", "1h" or "1d". */
export type StepUnit = `${number}${"m" | "h" | "d"}`;

export const DEFAULT_SCHEDULER_CONFIG: SchedulerConfig = {
  targetRetention: 0.9,
  fuzz: true,
  learningSteps: ["10m"],
  relearningSteps: ["10m"],
  maximumIntervalDays: 365 * 3,
};

/** Interval (in days) at which an item is shown as "Mastered". Display only. */
export const MASTERED_INTERVAL_DAYS = 21;

/** Lapses at which a concept is flagged "weak". */
export const WEAK_LAPSES = 3;

export interface Scheduler {
  /**
   * A brand-new item, due immediately. `itemId` (a concept id or compare-pair
   * id) seeds the fuzz, so items learned together spread out differently.
   */
  newItem(itemId: string, now: Date): SchedulerState;
  /** Apply one rating and return the item's next state. The input is not modified. */
  schedule(item: SchedulerState, rating: Rating, now: Date): SchedulerState;
}

export async function createScheduler(config: Partial<SchedulerConfig> = {}): Promise<Scheduler> {
  const full: SchedulerConfig = { ...DEFAULT_SCHEDULER_CONFIG, ...config };
  if (full.targetRetention < 0.8 || full.targetRetention > 0.95) {
    throw new RangeError(`targetRetention must be between 0.8 and 0.95, got ${full.targetRetention}`);
  }

  const engine = await DefaultScheduler({
    version: "FSRS-7",
    desiredRetention: full.targetRetention,
    enableFuzz: full.fuzz,
    enableShortTerm: true,
    learningSteps: full.learningSteps,
    relearningSteps: full.relearningSteps,
    maximumInterval: full.maximumIntervalDays,
  });

  return {
    newItem(itemId, now) {
      return fromCard(engine.newCard({ now, cardId: itemId }));
    },
    schedule(item, rating, now) {
      // toCard rebuilds the library's card from our state plus its own `model` fields.
      const card = toCard(item) as unknown as Parameters<typeof engine.review>[0]["card"];
      const result = engine.review({ card, grade: RATING_TO_FSRS[rating], now });
      return fromCard(result.card);
    },
  };
}

// ---------------------------------------------------------------------------
// Display helpers (they never change scheduling)
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Translation between our state shape and the ts-fsrs card
// ---------------------------------------------------------------------------

const RATING_TO_FSRS = {
  again: FsrsRating.Again,
  hard: FsrsRating.Hard,
  good: FsrsRating.Good,
  easy: FsrsRating.Easy,
} as const satisfies Record<Rating, number>;

const STATE_NAMES: Record<number, ItemState> = {
  [FsrsState.New]: "new",
  [FsrsState.Learning]: "learning",
  [FsrsState.Review]: "review",
  [FsrsState.Relearning]: "relearning",
};

const STATE_NUMBERS: Record<ItemState, number> = {
  new: FsrsState.New,
  learning: FsrsState.Learning,
  review: FsrsState.Review,
  relearning: FsrsState.Relearning,
};

/** The library card, loosely typed: we only rely on the fields named here. */
type FsrsCard = {
  state: number;
  dueAt: Date;
  lastReviewAt: Date | null;
  scheduledDays: number;
  reps: number;
  lapses: number;
  [modelField: string]: unknown;
};

/** Library card -> our JSON-friendly state. Everything model-specific goes into `model`. */
function fromCard(card: FsrsCard): SchedulerState {
  const { state, dueAt, lastReviewAt, scheduledDays, reps, lapses, ...model } = card;
  const stateName = STATE_NAMES[state];
  if (!stateName) throw new Error(`Unknown FSRS state ${state}`);
  return {
    state: stateName,
    due: dueAt.toISOString(),
    scheduledDays,
    reps,
    lapses,
    lastReview: lastReviewAt ? lastReviewAt.toISOString() : null,
    model: model as SchedulerState["model"],
  };
}

/** Our state -> the library card (dates back to Date objects). */
function toCard(item: SchedulerState): FsrsCard {
  return {
    ...item.model,
    state: STATE_NUMBERS[item.state],
    dueAt: new Date(item.due),
    lastReviewAt: item.lastReview ? new Date(item.lastReview) : null,
    scheduledDays: item.scheduledDays,
    reps: item.reps,
    lapses: item.lapses,
  };
}
