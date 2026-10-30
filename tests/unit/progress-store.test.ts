/** Progress store: round-trips, persistence across restarts, and settings. */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createScheduler } from "../../src/core/srs/scheduler.ts";
import { openProgressStore, type ProgressStore } from "../../src/progress/store.ts";
import { DEFAULT_SETTINGS, type ReviewItem, UserConcept } from "../../src/schema/progress.ts";

const NOW = new Date("2026-11-01T09:00:00.000Z");
const scheduler = await createScheduler({ fuzz: false });

function reviewItem(itemId: string, due: Date): ReviewItem {
  const state = { ...scheduler.newItem(itemId, NOW), due: due.toISOString() };
  return { itemId, fsrsState: state, due: state.due, lastReviewed: null, lapses: 0, promptHistory: [] };
}

let store: ProgressStore;
let tempDir: string | null = null;
afterEach(() => {
  store?.close();
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = null;
});

describe("progress store", () => {
  it("creates an empty store at the latest schema version", () => {
    store = openProgressStore(":memory:");
    expect(store.schemaVersion()).toBe(2);
    expect(store.listReviewItems()).toEqual([]);
    expect(store.getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("round-trips review items and updates them in place", () => {
    store = openProgressStore(":memory:");
    const item = reviewItem("cosine-similarity", NOW);
    store.putReviewItem(item);
    expect(store.getReviewItem("cosine-similarity")).toEqual(item);

    const reviewed = scheduler.schedule(item.fsrsState, "good", NOW);
    store.putReviewItem({ ...item, fsrsState: reviewed, due: reviewed.due, lastReviewed: NOW.toISOString() });
    expect(store.listReviewItems()).toHaveLength(1);
    expect(store.getReviewItem("cosine-similarity")!.fsrsState.state).toBe("review");
  });

  it("lists due items, most overdue first", () => {
    store = openProgressStore(":memory:");
    const day = 24 * 3600 * 1000;
    store.putReviewItem(reviewItem("later", new Date(NOW.getTime() + day)));
    store.putReviewItem(reviewItem("due-today", NOW));
    store.putReviewItem(reviewItem("overdue", new Date(NOW.getTime() - 2 * day)));
    store.putReviewItem(reviewItem("compare:dot-product+euclidean-distance", new Date(NOW.getTime() - day)));

    expect(store.listDueItems(NOW).map((i) => i.itemId)).toEqual([
      "overdue",
      "compare:dot-product+euclidean-distance",
      "due-today",
    ]);
  });

  it("stores attempts and filters them by concept", () => {
    store = openProgressStore(":memory:");
    store.addAttempt({ id: "a1", questionOrCardId: "cosine-similarity-mcq-1", conceptId: "cosine-similarity", timestamp: NOW.toISOString(), response: { chosen: 0 }, autoResult: "correct", ratingGiven: "good" });
    store.addAttempt({ id: "a2", questionOrCardId: "vector-mcq-1", conceptId: "vector", timestamp: NOW.toISOString(), response: { chosen: 2 }, autoResult: "wrong", ratingGiven: "again" });

    expect(store.listAttempts()).toHaveLength(2);
    expect(store.listAttempts({ conceptId: "vector" }).map((a) => a.id)).toEqual(["a2"]);
    expect(store.listAttempts({ conceptId: "vector" })[0]!.response).toEqual({ chosen: 2 });
  });

  it("stores learner-added concepts with sensible defaults", () => {
    store = openProgressStore(":memory:");
    const added = UserConcept.parse({ id: "flash-attention-3", term: "FlashAttention-3", definition: "A faster attention kernel.", source: "user-added", createdAt: NOW.toISOString() });
    store.putUserConcept(added);

    const loaded = store.getUserConcept("flash-attention-3")!;
    expect(loaded.source).toBe("user-added");
    expect(loaded.aliases).toEqual([]);
    expect(loaded.lessonId).toBeNull();
    expect(store.listUserConcepts()).toHaveLength(1);

    store.deleteUserConcept("flash-attention-3");
    expect(store.getUserConcept("flash-attention-3")).toBeNull();
  });

  it("stores flags", () => {
    store = openProgressStore(":memory:");
    store.addFlag({ id: "f1", targetId: "cosine-similarity-mcq-2", reason: "Option B is confusing", createdAt: NOW.toISOString(), resolved: false });
    expect(store.listFlags()[0]!.reason).toBe("Option B is confusing");
  });

  it("validates settings and rejects out-of-range values", () => {
    store = openProgressStore(":memory:");
    expect(store.updateSettings({ newPerDay: 20, theme: "dark" })).toMatchObject({ newPerDay: 20, theme: "dark", reviewsPerDay: 200 });
    expect(() => store.updateSettings({ targetRetention: 0.99 })).toThrow();
    expect(store.getSettings().targetRetention).toBe(0.9); // unchanged after the failed update
  });

  it("rejects invalid records instead of storing them", () => {
    store = openProgressStore(":memory:");
    const bad = { ...reviewItem("x", NOW), lapses: -1 };
    expect(() => store.putReviewItem(bad)).toThrow();
    expect(store.listReviewItems()).toEqual([]);
  });

  it("keeps everything after the app restarts", () => {
    tempDir = mkdtempSync(join(tmpdir(), "backprop-test-"));
    const path = join(tempDir, "progress.db");

    store = openProgressStore(path);
    store.putReviewItem(reviewItem("cosine-similarity", NOW));
    store.updateSettings({ newPerDay: 5 });
    store.close();

    store = openProgressStore(path); // migrations must not re-run or wipe data
    expect(store.schemaVersion()).toBe(2);
    expect(store.getReviewItem("cosine-similarity")).not.toBeNull();
    expect(store.getSettings().newPerDay).toBe(5);
  });
});
