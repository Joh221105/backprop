/**
 * Progress service, driven with the real content, an in-memory store and a
 * controllable clock. Includes the Phase 2 gate: complete a lesson, see its
 * concepts come due, review them, and see the intervals grow.
 */
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { buildContentBundle, type ContentBundle } from "../../src/core/content/bundle.ts";
import { lessonOfItem } from "../../src/core/content/lookup.ts";
import { buildDailyQueue } from "../../src/core/review/queue.ts";
import { validateAndIndex } from "../../src/core/validate/index.ts";
import { loadContentDir } from "../../src/content/loader.ts";
import { openProgressStore, type ProgressStore } from "../../src/progress/store.ts";
import { createClock } from "../../src/server/clock.ts";
import { createProgressService, type ProgressService, ServiceError } from "../../src/server/service.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const DAY = 24 * 3600 * 1000;

function loadBundle(): ContentBundle {
  const { files } = loadContentDir(resolve(ROOT, "content"));
  const { index, report } = validateAndIndex(files);
  if (!index || !report.ok) throw new Error("content/ must validate for these tests");
  return buildContentBundle(index);
}
const content = loadBundle();
const firstLesson = content.lessons[0]!;
const secondLesson = content.lessons[1]!;

let store: ProgressStore;
let service: ProgressService;
let nowMs: number;

beforeEach(async () => {
  nowMs = new Date("2026-11-02T10:00:00").getTime(); // local 10:00, well inside a study day
  store = openProgressStore(":memory:");
  service = await createProgressService({ store, content, clock: createClock(0, () => nowMs), devMode: true });
});

/** Answer a concept's quick check correctly or not, as the lesson page does. */
function answerQuickCheck(conceptId: string, correct: boolean) {
  const q = content.questions.find((x) => x.type === "mcq" && x.quickCheck && x.conceptIds.includes(conceptId))!;
  return service.recordAnswer({
    promptId: q.id,
    conceptId,
    context: "quick-check",
    response: { chosenIndex: 0 },
    autoResult: correct ? "correct" : "wrong",
    rating: correct ? "good" : "again",
  });
}

/** The review queue as the review page computes it. */
function queueNow() {
  const snap = service.snapshot();
  return buildDailyQueue({
    items: snap.reviewItems,
    now: new Date(snap.now),
    newPerDay: snap.settings.newPerDay,
    reviewsPerDay: snap.settings.reviewsPerDay,
    newDoneToday: snap.today.newDone,
    reviewsDoneToday: snap.today.reviewsDone,
    lessonOf: (id) => lessonOfItem(content, id),
  }).queue;
}

function reviewGood(itemId: string) {
  const prompt = content.flashcards.find((f) => f.kind !== "compare" && f.conceptId === itemId)!;
  return service.recordAnswer({
    promptId: prompt.id,
    conceptId: itemId,
    itemId,
    context: "review",
    response: { flipped: true },
    autoResult: "self-graded",
    rating: "good",
  });
}

describe("Phase 2 gate: lesson -> due -> review -> intervals grow", () => {
  it("works end to end", () => {
    // 1. Read the lesson: answer each quick check, then finish the lesson.
    for (const id of firstLesson.conceptIds) {
      const { item } = answerQuickCheck(id, true);
      expect(item).toBeNull(); // not scheduled until the lesson is complete
    }
    expect(queueNow()).toEqual([]);
    const { created } = service.completeLesson(firstLesson.id, 1);
    const conceptItems = created.filter((i) => !i.itemId.startsWith("compare:"));
    expect(conceptItems.map((i) => i.itemId).sort()).toEqual([...firstLesson.conceptIds].sort());

    // 2. The quick-check rating was the first review, so nothing is due today...
    for (const item of conceptItems) {
      expect(item.fsrsState.reps).toBe(1);
      expect(new Date(item.due).getTime()).toBeGreaterThan(nowMs + DAY / 2);
    }
    const conceptQueue = () => queueNow().filter((id) => !id.startsWith("compare:"));
    expect(conceptQueue()).toEqual([]);

    // ...and once the clock reaches their due dates, they show up in the queue.
    const firstIntervals = new Map(conceptItems.map((i) => [i.itemId, i.fsrsState.scheduledDays]));
    nowMs = Math.max(...conceptItems.map((i) => new Date(i.due).getTime())) + 60_000;
    expect(conceptQueue().sort()).toEqual([...firstLesson.conceptIds].sort());

    // 3. Review them all as Good: every interval grows.
    const secondIntervals = new Map<string, number>();
    for (const id of conceptQueue()) {
      const { item } = reviewGood(id);
      expect(item!.fsrsState.scheduledDays).toBeGreaterThan(firstIntervals.get(id)!);
      secondIntervals.set(id, item!.fsrsState.scheduledDays);
    }
    expect(conceptQueue()).toEqual([]);

    // 4. And again at the next due date: intervals keep growing.
    const items = service.snapshot().reviewItems.filter((i) => firstLesson.conceptIds.includes(i.itemId));
    nowMs = Math.max(...items.map((i) => new Date(i.due).getTime())) + 60_000;
    for (const id of conceptQueue()) {
      const { item } = reviewGood(id);
      expect(item!.fsrsState.scheduledDays).toBeGreaterThan(secondIntervals.get(id)!);
    }
  });
});

describe("answers and lessons", () => {
  it("uses the FIRST rating from the lesson as the first review, at the time it was given", () => {
    const [a] = firstLesson.conceptIds;
    answerQuickCheck(a!, false); // first: wrong
    const firstAt = nowMs;
    nowMs += 5 * 60_000;
    answerQuickCheck(a!, true); // later: right, but only the first counts
    const { created } = service.completeLesson(firstLesson.id, 0.5);
    const item = created.find((i) => i.itemId === a)!;
    expect(item.lastReviewed).toBe(new Date(firstAt).toISOString());
    expect(item.fsrsState.state).toBe("learning"); // "again" on a new item
  });

  it("schedules unrated lesson concepts as new, due now", () => {
    const { created } = service.completeLesson(firstLesson.id, 1);
    const item = created.find((i) => i.itemId === firstLesson.conceptIds[0])!;
    expect(item.fsrsState.state).toBe("new");
    expect(new Date(item.due).getTime()).toBe(nowMs);
  });

  it("records the lesson, and completing it again keeps existing schedules", () => {
    service.completeLesson(firstLesson.id, 0.6);
    const before = store.getReviewItem(firstLesson.conceptIds[0]!);
    nowMs += DAY;
    const { created, progress } = service.completeLesson(firstLesson.id, 0.9);
    expect(progress.timesCompleted).toBe(2);
    expect(progress.lastScore).toBe(0.9);
    expect(created.filter((i) => firstLesson.conceptIds.includes(i.itemId))).toEqual([]);
    expect(store.getReviewItem(firstLesson.conceptIds[0]!)).toEqual(before);
  });

  it("an answer for a scheduled concept updates its schedule and records the state before", () => {
    service.completeLesson(firstLesson.id, 1);
    const id = firstLesson.conceptIds[0]!;
    const { attempt, item } = reviewGood(id);
    expect(attempt.stateBefore).toBe("new");
    expect(item!.fsrsState.reps).toBe(1);
    expect(item!.promptHistory).toHaveLength(1);
    expect(service.snapshot().today.newDone).toBe(1);
  });

  it("free-browse ratings of an unlearned concept change nothing but are recorded", () => {
    const id = secondLesson.conceptIds[0]!;
    const card = content.flashcards.find((f) => f.kind !== "compare" && f.conceptId === id)!;
    const { item, attempt } = service.recordAnswer({
      promptId: card.id, conceptId: id, context: "browse", response: {}, autoResult: "self-graded", rating: "good",
    });
    expect(item).toBeNull();
    expect(attempt.stateBefore).toBeNull();
    expect(store.getReviewItem(id)).toBeNull();
  });

  it("Add to reviews schedules a concept as new, once", () => {
    const id = secondLesson.conceptIds[0]!;
    const item = service.addToReviews(id);
    expect(item.fsrsState.state).toBe("new");
    expect(service.addToReviews(id)).toEqual(item);
  });

  it("creates a compare-pair item once both of its concepts are scheduled", () => {
    const pairCard = content.flashcards.find(
      (f) => f.kind === "compare" && content.concepts[f.pairIds[0]] && content.concepts[f.pairIds[1]],
    );
    if (!pairCard || pairCard.kind !== "compare") return; // content has no written pair yet
    const [a, b] = pairCard.pairIds;
    service.addToReviews(a);
    const pairId = `compare:${[a, b].sort().join("+")}`;
    expect(store.getReviewItem(pairId)).toBeNull();
    service.addToReviews(b);
    expect(store.getReviewItem(pairId)?.fsrsState.state).toBe("new");
  });

  it("rejects unknown prompts, lessons and concepts", () => {
    expect(() =>
      service.recordAnswer({ promptId: "nope", conceptId: "x", context: "review", response: {}, autoResult: null, rating: "good" }),
    ).toThrow(ServiceError);
    expect(() => service.completeLesson("nope", 1)).toThrow(ServiceError);
    expect(() => service.addToReviews("nope")).toThrow(ServiceError);
  });
});

describe("snapshot, settings and clock", () => {
  it("reports today's counts, retention and the dev clock", () => {
    const snap = service.snapshot();
    expect(snap.today).toEqual({ newDone: 0, reviewsDone: 0 });
    expect(snap.retention30d).toBeNull();
    expect(snap.dev).toEqual({ clockOffsetDays: 0 });
  });

  it("time travel shifts now, and is refused outside dev mode", async () => {
    service.setClockOffsetDays(3);
    expect(new Date(service.snapshot().now).getTime()).toBe(nowMs + 3 * DAY);

    const prod = await createProgressService({ store, content, clock: createClock(0, () => nowMs) });
    expect(() => prod.setClockOffsetDays(1)).toThrow(ServiceError);
    expect(prod.snapshot().dev).toBeNull();
  });

  it("changing target retention rebuilds the scheduler", async () => {
    await service.updateSettings({ targetRetention: 0.95 });
    expect(service.snapshot().settings.targetRetention).toBe(0.95);
    await expect(service.updateSettings({ targetRetention: 0.5 })).rejects.toThrow();
  });
});
