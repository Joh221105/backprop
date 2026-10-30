/**
 * SRS scheduler tests. Phase 1 gate: all four ratings and the relearning path.
 */
import { describe, expect, it } from "vitest";
import {
  createScheduler,
  isDue,
  isMastered,
  isWeak,
  MASTERED_INTERVAL_DAYS,
} from "../../src/core/srs/scheduler.ts";
import { type Rating, SchedulerState } from "../../src/schema/progress.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START = new Date("2026-11-01T09:00:00.000Z");

// Fuzz off so intervals are exact and easy to compare.
const scheduler = await createScheduler({ fuzz: false });

/** Milliseconds from `now` until the item is due. */
const msUntilDue = (item: SchedulerState, now: Date) => new Date(item.due).getTime() - now.getTime();

/** Review an item exactly when it comes due, returning the new state and time. */
function reviewWhenDue(item: SchedulerState, rating: Rating) {
  const now = new Date(item.due);
  return { item: scheduler.schedule(item, rating, now), now };
}

/** A concept that has graduated to Review and been answered "good" a few times. */
function matureReviewItem(goodReviews = 1): SchedulerState {
  let item = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "good", START);
  while (item.state !== "review") item = reviewWhenDue(item, "good").item;
  for (let i = 0; i < goodReviews; i++) item = reviewWhenDue(item, "good").item;
  return item;
}

describe("new items", () => {
  it("start in the New state and are due immediately", () => {
    const item = scheduler.newItem("cosine-similarity", START);
    expect(item.state).toBe("new");
    expect(item.due).toBe(START.toISOString());
    expect(item.reps).toBe(0);
    expect(item.lapses).toBe(0);
    expect(item.lastReview).toBeNull();
  });

  it("Again: moves to Learning and comes back in 10 minutes (same session)", () => {
    const next = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "again", START);
    expect(next.state).toBe("learning");
    expect(msUntilDue(next, START)).toBe(10 * MINUTE);
    expect(next.lapses).toBe(0); // a lapse only counts once an item has reached Review
  });

  it("Hard: stays in Learning and comes back later the same day", () => {
    const next = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "hard", START);
    expect(next.state).toBe("learning");
    expect(msUntilDue(next, START)).toBeGreaterThanOrEqual(10 * MINUTE);
    expect(msUntilDue(next, START)).toBeLessThan(DAY);
  });

  it("Good: graduates to Review with an interval of days", () => {
    const next = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "good", START);
    expect(next.state).toBe("review");
    expect(next.scheduledDays).toBeGreaterThanOrEqual(1);
  });

  it("Easy: graduates to Review with a longer interval than Good", () => {
    const good = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "good", START);
    const easy = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "easy", START);
    expect(easy.state).toBe("review");
    expect(easy.scheduledDays).toBeGreaterThan(good.scheduledDays);
  });

  it("records the review time and count", () => {
    const next = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "good", START);
    expect(next.lastReview).toBe(START.toISOString());
    expect(next.reps).toBe(1);
  });
});

describe("review items", () => {
  it("orders the four ratings: Again < Hard < Good < Easy", () => {
    const item = matureReviewItem();
    const now = new Date(item.due);
    const wait = (r: Rating) => msUntilDue(scheduler.schedule(item, r, now), now);
    expect(wait("again")).toBeLessThan(wait("hard"));
    expect(wait("hard")).toBeLessThan(wait("good"));
    expect(wait("good")).toBeLessThan(wait("easy"));
  });

  it("Hard, Good and Easy keep the item in Review", () => {
    const item = matureReviewItem();
    const now = new Date(item.due);
    for (const rating of ["hard", "good", "easy"] as const) {
      const next = scheduler.schedule(item, rating, now);
      expect(next.state).toBe("review");
      expect(next.lapses).toBe(item.lapses);
    }
  });

  it("intervals grow with each successful review", () => {
    let item = matureReviewItem(0);
    const intervals = [item.scheduledDays];
    for (let i = 0; i < 4; i++) {
      item = reviewWhenDue(item, "good").item;
      intervals.push(item.scheduledDays);
    }
    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeGreaterThan(intervals[i - 1]!);
    }
  });
});

describe("relearning path", () => {
  it("Again on a Review item moves it to Relearning, counts a lapse, and brings it back within a day", () => {
    const item = matureReviewItem();
    const now = new Date(item.due);
    const failed = scheduler.schedule(item, "again", now);

    expect(failed.state).toBe("relearning");
    expect(failed.lapses).toBe(item.lapses + 1);
    // At least the 10-minute relearning step; FSRS-7 may wait longer, but never past a day.
    expect(msUntilDue(failed, now)).toBeGreaterThanOrEqual(10 * MINUTE);
    expect(msUntilDue(failed, now)).toBeLessThanOrEqual(DAY);
    // Memory is weaker than the scheduler thought.
    expect(failed.model.stability as number).toBeLessThan(item.model.stability as number);
  });

  it("Again during Relearning keeps it in Relearning without a second lapse", () => {
    const item = matureReviewItem();
    const failed = reviewWhenDue(item, "again").item;
    const failedAgain = reviewWhenDue(failed, "again").item;
    expect(failedAgain.state).toBe("relearning");
    expect(failedAgain.lapses).toBe(failed.lapses);
  });

  it("Good after relearning returns it to Review with a shorter interval than before the lapse", () => {
    const item = matureReviewItem();
    const failed = reviewWhenDue(item, "again").item;
    const recovered = reviewWhenDue(failed, "good").item;

    expect(recovered.state).toBe("review");
    expect(recovered.scheduledDays).toBeGreaterThanOrEqual(1);
    expect(recovered.scheduledDays).toBeLessThan(item.scheduledDays);
    expect(recovered.lapses).toBe(1);
  });
});

describe("scheduler properties", () => {
  it("does not modify the item passed in", () => {
    const item = matureReviewItem();
    const copy = structuredClone(item);
    scheduler.schedule(item, "again", new Date(item.due));
    expect(item).toEqual(copy);
  });

  it("is deterministic, even with fuzz on", async () => {
    const fuzzy = await createScheduler({ fuzz: true });
    const item = matureReviewItem();
    const now = new Date(item.due);
    expect(fuzzy.schedule(item, "good", now)).toEqual(fuzzy.schedule(item, "good", now));
  });

  it("schedules sooner when the target retention is higher", async () => {
    const item = matureReviewItem();
    const now = new Date(item.due);
    const relaxed = (await createScheduler({ fuzz: false, targetRetention: 0.8 })).schedule(item, "good", now);
    const strict = (await createScheduler({ fuzz: false, targetRetention: 0.95 })).schedule(item, "good", now);
    expect(strict.scheduledDays).toBeLessThan(relaxed.scheduledDays);
  });

  it("rejects a target retention outside 0.8 to 0.95", async () => {
    await expect(createScheduler({ targetRetention: 0.5 })).rejects.toThrow(RangeError);
    await expect(createScheduler({ targetRetention: 0.99 })).rejects.toThrow(RangeError);
  });

  it("gives different items different fuzz, so they spread out", async () => {
    const fuzzy = await createScheduler({ fuzz: true });
    const dueDays = new Set<number>();
    for (let i = 0; i < 20; i++) {
      let item = fuzzy.newItem(`concept-${i}`, START);
      item = fuzzy.schedule(item, "good", START);
      item = fuzzy.schedule(item, "good", new Date(item.due));
      dueDays.add(Math.floor(new Date(item.due).getTime() / DAY));
    }
    expect(dueDays.size).toBeGreaterThan(1);
  });

  it("survives a JSON round trip (as stored in the database)", () => {
    const item = matureReviewItem();
    const restored = JSON.parse(JSON.stringify(item)) as SchedulerState;
    const now = new Date(item.due);
    expect(scheduler.schedule(restored, "good", now)).toEqual(scheduler.schedule(item, "good", now));
  });

  it("produces states that match the stored SchedulerState schema", () => {
    let item = scheduler.newItem("cosine-similarity", START);
    for (const rating of ["again", "good", "good", "again", "good", "easy"] as const) {
      item = reviewWhenDue(item, rating).item;
      expect(() => SchedulerState.parse(item)).not.toThrow();
    }
  });
});

describe("display helpers", () => {
  it("isDue compares the due date with now", () => {
    const item = scheduler.schedule(scheduler.newItem("cosine-similarity", START), "again", START);
    expect(isDue(item, START)).toBe(false);
    expect(isDue(item, new Date(START.getTime() + 10 * MINUTE))).toBe(true);
  });

  it("isMastered needs a Review interval of 21 days or more", () => {
    const base = matureReviewItem();
    expect(isMastered({ ...base, scheduledDays: MASTERED_INTERVAL_DAYS - 1 })).toBe(false);
    expect(isMastered({ ...base, scheduledDays: MASTERED_INTERVAL_DAYS })).toBe(true);
    expect(isMastered({ ...base, state: "relearning", scheduledDays: 30 })).toBe(false);
  });

  it("isWeak needs 3 or more lapses", () => {
    const base = matureReviewItem();
    expect(isWeak({ ...base, lapses: 2 })).toBe(false);
    expect(isWeak({ ...base, lapses: 3 })).toBe(true);
  });
});
