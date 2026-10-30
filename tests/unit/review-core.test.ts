/** Review queue, prompt rotation, lesson checks, term links and markdown fixes. */
import { describe, expect, it } from "vitest";
import type { ContentBundle } from "../../src/core/content/bundle.ts";
import type { Prompt } from "../../src/core/content/lookup.ts";
import { comparePairId, isReviewable, parseComparePairId } from "../../src/core/content/lookup.ts";
import { displayMathOnOwnLines } from "../../src/core/markdown.ts";
import { startOfStudyDay } from "../../src/core/review/day.ts";
import { buildLessonCheck } from "../../src/core/review/lesson-check.ts";
import { choosePrompt } from "../../src/core/review/prompts.ts";
import { buildDailyQueue, interleave } from "../../src/core/review/queue.ts";
import { buildTermMatcher, splitByTerms } from "../../src/core/term-links.ts";
import type { ItemState, ReviewItem } from "../../src/schema/progress.ts";

const NOW = new Date("2026-11-02T10:00:00"); // local time
const H = 3600 * 1000;

function item(itemId: string, dueOffsetHours: number, state: ItemState = "review", scheduledDays = 3): ReviewItem {
  const due = new Date(NOW.getTime() + dueOffsetHours * H).toISOString();
  return {
    itemId,
    due,
    lastReviewed: null,
    lapses: 0,
    promptHistory: [],
    fsrsState: { state, due, scheduledDays, reps: 1, lapses: 0, lastReview: null, model: {} },
  };
}

const queueOf = (items: ReviewItem[], extra: Partial<Parameters<typeof buildDailyQueue>[0]> = {}) =>
  buildDailyQueue({
    items,
    now: NOW,
    newPerDay: 15,
    reviewsPerDay: 200,
    newDoneToday: 0,
    reviewsDoneToday: 0,
    lessonOf: (id) => id.split("/")[0],
    ...extra,
  });

describe("daily queue", () => {
  it("puts overdue items first, then today's, and leaves future items out", () => {
    const result = queueOf([item("a/today", -1), item("b/overdue", -30), item("c/future", 5)]);
    expect(result.queue).toEqual(["b/overdue", "a/today"]);
    expect(result.nextDueAt).toBeNull();
  });

  it("puts never-reviewed items after reviews and caps them per day", () => {
    const result = queueOf([item("a/new1", -1, "new"), item("b/new2", -1, "new"), item("c/rev", -1)], { newPerDay: 3, newDoneToday: 2 });
    expect(result.queue).toEqual(["c/rev", "a/new1"]);
    expect(result.heldBack).toBe(1);
  });

  it("caps reviews per day", () => {
    const result = queueOf([item("a/1", -3), item("b/2", -2), item("c/3", -1)], { reviewsPerDay: 2, reviewsDoneToday: 1 });
    expect(result.queue).toEqual(["a/1"]);
    expect(result.heldBack).toBe(2);
  });

  it("avoids two items from the same lesson back to back", () => {
    const result = queueOf([item("x/1", -4), item("x/2", -3), item("y/1", -2), item("x/3", -1)]);
    expect(result.queue).toEqual(["x/1", "y/1", "x/2", "x/3"]);
  });

  it("interleave keeps order when lessons already alternate", () => {
    const items = [item("x/1", -3), item("y/1", -2), item("x/2", -1)];
    expect(interleave(items, (id) => id.split("/")[0]).map((i) => i.itemId)).toEqual(["x/1", "y/1", "x/2"]);
  });

  it("learns ahead: shows a learning item due within 20 minutes when nothing else is due", () => {
    const soon = item("a/learning", 0.25, "learning");
    expect(queueOf([soon]).queue).toEqual(["a/learning"]);
    expect(queueOf([item("a/review", 0.25)]).queue).toEqual([]);
  });

  it("reports when the next item comes due", () => {
    const later = item("a/later", 30);
    expect(queueOf([later]).nextDueAt).toBe(later.due);
  });

  it("a study day starts at 4 am", () => {
    expect(startOfStudyDay(new Date("2026-11-02T03:00:00")).toString()).toBe(new Date("2026-11-01T04:00:00").toString());
    expect(startOfStudyDay(new Date("2026-11-02T05:00:00")).toString()).toBe(new Date("2026-11-02T04:00:00").toString());
  });
});

describe("prompt rotation", () => {
  const prompts: Prompt[] = [
    { source: "flashcard", id: "c-t2m", kind: "term_to_meaning", card: {} as never },
    { source: "flashcard", id: "c-m2t", kind: "meaning_to_term", card: {} as never },
    { source: "question", id: "c-mcq-1", kind: "mcq", question: {} as never },
    { source: "question", id: "c-mcq-2", kind: "mcq", question: {} as never },
    { source: "question", id: "c-recall", kind: "recall_term", question: {} as never },
  ];
  const use = (promptId: string, promptKind: string, hoursAgo: number) => ({
    promptId,
    promptKind,
    at: new Date(NOW.getTime() - hoursAgo * H).toISOString(),
  });
  const withHistory = (history: ReturnType<typeof use>[], scheduledDays = 3) => ({
    promptHistory: history,
    fsrsState: item("c", 0, "review", scheduledDays).fsrsState,
  });

  it("starts with the first never-used kind", () => {
    expect(choosePrompt(prompts, withHistory([]))!.id).toBe("c-t2m");
  });

  it("picks the least recently used kind, then the least recently used prompt of that kind", () => {
    const history = [use("c-t2m", "term_to_meaning", 5), use("c-m2t", "meaning_to_term", 4), use("c-recall", "recall_term", 3), use("c-mcq-1", "mcq", 10)];
    expect(choosePrompt(prompts, withHistory(history))!.id).toBe("c-mcq-2");
  });

  it("favours typed recall once the interval passes 7 days", () => {
    const history = [use("c-t2m", "term_to_meaning", 50), use("c-m2t", "meaning_to_term", 40), use("c-mcq-1", "mcq", 30), use("c-mcq-2", "mcq", 30), use("c-recall", "recall_term", 20)];
    expect(choosePrompt(prompts, withHistory(history, 3))!.kind).toBe("term_to_meaning");
    expect(choosePrompt(prompts, withHistory(history, 10))!.kind).toBe("recall_term");
  });

  it("returns null when there is nothing to show", () => {
    expect(choosePrompt([], withHistory([]))).toBeNull();
  });
});

describe("reviewable items", () => {
  it("skips items whose concept is no longer in the content", () => {
    const bundle = { concepts: { a: {}, b: {} } } as unknown as ContentBundle;
    expect(isReviewable(bundle, "a")).toBe(true);
    expect(isReviewable(bundle, "gone")).toBe(false);
    expect(isReviewable(bundle, "compare:a+b")).toBe(true);
    expect(isReviewable(bundle, "compare:a+gone")).toBe(false);
  });
});

describe("compare pair ids", () => {
  it("are order independent and parse back", () => {
    expect(comparePairId("b", "a")).toBe("compare:a+b");
    expect(parseComparePairId("compare:a+b")).toEqual(["a", "b"]);
    expect(parseComparePairId("vector")).toBeNull();
  });
});

describe("end-of-lesson check", () => {
  const mcq = (id: string, conceptId: string, quickCheck = false) => ({
    id, type: "mcq" as const, conceptIds: [conceptId], prompt: "?", quickCheck, correctIndex: 0,
    options: [1, 2, 3, 4].map((n) => ({ text: String(n), explanation: "." })),
  });
  const bundle = {
    lessons: [
      { id: "l1", moduleId: "m", title: "L1", order: 1, conceptIds: ["old"] },
      { id: "l2", moduleId: "m", title: "L2", order: 2, conceptIds: ["a", "b", "c"] },
    ],
    concepts: { old: {}, a: {}, b: {}, c: {} },
    questions: [
      mcq("old-q", "old", true),
      ...["a", "b", "c"].flatMap((c) => [mcq(`${c}-qc`, c, true), mcq(`${c}-q2`, c), { ...mcq(`${c}-sc`, c), type: "scenario" as const }]),
      { id: "a-recall", type: "recall_term" as const, conceptIds: ["a"], prompt: "?", acceptedAnswers: [] },
    ],
  } as unknown as ContentBundle;

  const check = (seed: number, learned = ["old"]) =>
    buildLessonCheck({ bundle, lessonId: "l2", learnedConceptIds: new Set(learned), seed });

  it("has 5 to 8 questions, covers every lesson concept and includes an earlier one", () => {
    const qs = check(1);
    expect(qs.length).toBeGreaterThanOrEqual(5);
    expect(qs.length).toBeLessThanOrEqual(8);
    for (const c of ["a", "b", "c", "old"]) expect(qs.some((q) => q.conceptIds.includes(c))).toBe(true);
  });

  it("prefers questions other than the quick checks", () => {
    const ids = check(2).map((q) => q.id);
    expect(ids.filter((id) => id.endsWith("-qc"))).toEqual([]);
  });

  it("mixes question types", () => {
    const types = new Set(check(3).map((q) => q.type));
    expect(types).toEqual(new Set(["mcq", "scenario", "recall_term"]));
  });

  it("is reproducible for a seed", () => {
    expect(check(42).map((q) => q.id)).toEqual(check(42).map((q) => q.id));
  });
});

describe("term links", () => {
  const bundle = {
    conceptOrder: ["vector", "dot-product", "matrix"],
    concepts: {
      vector: { term: "Vector", aliases: [] },
      "dot-product": { term: "Dot product", aliases: ["inner product", "dp"] },
      matrix: { term: "Matrix", aliases: ["matrices"] },
    },
  } as unknown as ContentBundle;
  const matcher = buildTermMatcher(bundle);

  it("links whole-word mentions, longest term first, once per concept", () => {
    const segments = splitByTerms("A dot product of a vector with a vector; vectors are lists.", matcher, new Set());
    expect(segments.filter((s) => s.conceptId)).toEqual([
      { text: "dot product", conceptId: "dot-product" },
      { text: "vector", conceptId: "vector" },
    ]);
    expect(segments.map((s) => s.text).join("")).toBe("A dot product of a vector with a vector; vectors are lists.");
  });

  it("matches acronym-style names only with exact capitalization", () => {
    const acronyms = {
      conceptOrder: ["clip", "lora", "lora-radio"],
      concepts: {
        clip: { term: "CLIP", aliases: [] },
        lora: { term: "LoRA (low-rank adaptation)", aliases: ["LoRA"] },
        "lora-radio": { term: "LoRa (long range radio)", aliases: ["LoRa"] },
      },
    } as unknown as ContentBundle;
    const m = buildTermMatcher(acronyms);
    const linked = (text: string) => splitByTerms(text, m, new Set()).filter((s) => s.conceptId).map((s) => s.conceptId);
    expect(linked("We clip the gradient.")).toEqual([]);
    expect(linked("CLIP scores image-text pairs.")).toEqual(["clip"]);
    expect(linked("Fine-tune with LoRA over a LoRa link.")).toEqual(["lora", "lora-radio"]);
  });

  it("matches aliases, skips the page's own concept, and ignores very short aliases", () => {
    const linked = splitByTerms("Two matrices and an inner product (dp).", matcher, new Set(), new Set(["matrix"]));
    expect(linked.filter((s) => s.conceptId).map((s) => s.conceptId)).toEqual(["dot-product"]);
  });
});

describe("display math", () => {
  it("fences a formula that sits alone on its line", () => {
    expect(displayMathOnOwnLines("Intro:\n\n$$a+b$$\n\nAfter.")).toBe("Intro:\n\n$$\na+b\n$$\n\nAfter.");
  });

  it("leaves inline math and already-fenced blocks alone", () => {
    const text = "Inline $x$ and $$y$$ here.\n\n$$\nz\n$$";
    expect(displayMathOnOwnLines(text)).toBe(text);
  });
});
