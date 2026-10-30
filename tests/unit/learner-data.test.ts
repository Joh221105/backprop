/**
 * Learner data: add-a-term, flags, export/import round trip, reset, and daily
 * backups. Uses the real content with an in-memory store.
 */
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildContentBundle } from "../../src/core/content/bundle.ts";
import { promptsForItem } from "../../src/core/content/lookup.ts";
import { needsAuthoring, userConceptId, withUserConcepts } from "../../src/core/content/user-concepts.ts";
import { validateAndIndex } from "../../src/core/validate/index.ts";
import { loadContentDir } from "../../src/content/loader.ts";
import { planBackups, runDailyBackup } from "../../src/progress/backup.ts";
import { openProgressStore, type ProgressStore } from "../../src/progress/store.ts";
import { createClock } from "../../src/server/clock.ts";
import { createProgressService, type ProgressService, ServiceError } from "../../src/server/service.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const { index } = validateAndIndex(loadContentDir(resolve(ROOT, "content")).files);
const content = buildContentBundle(index!);
const lesson = content.lessons[0]!;

let store: ProgressStore;
let service: ProgressService;
let nowMs: number;
let tempDir: string | null = null;

beforeEach(async () => {
  nowMs = new Date("2026-11-02T10:00:00").getTime();
  store = openProgressStore(":memory:");
  service = await createProgressService({ store, content, clock: createClock(0, () => nowMs) });
});
afterEach(() => {
  store.close();
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  tempDir = null;
});

describe("add a term", () => {
  it("creates a learner-added concept that is due for review immediately", () => {
    const c = service.addUserConcept({ term: "FlashAttention-3", definition: "A faster attention kernel for new GPUs.", aliases: [" FA3 ", ""] });
    expect(c.id).toBe("user-flashattention-3");
    expect(c.source).toBe("user-added");
    expect(c.aliases).toEqual(["FA3"]);
    const item = store.getReviewItem(c.id)!;
    expect(item.fsrsState.state).toBe("new");
    expect(new Date(item.due).getTime()).toBe(nowMs);
  });

  it("gets two flashcards and appears in the merged bundle, so it can be reviewed", () => {
    const c = service.addUserConcept({ term: "Mixup", definition: "Blend two training images and their labels.", analogy: "Mixing two paint colours." });
    const merged = withUserConcepts(content, store.listUserConcepts());
    expect(merged.concepts[c.id]?.source).toBe("user-added");
    const prompts = promptsForItem(merged, c.id);
    expect(prompts.map((p) => p.kind)).toEqual(["term_to_meaning", "meaning_to_term"]);

    // Answering one of its cards schedules it.
    const { item } = service.recordAnswer({
      promptId: `${c.id}-t2m`, conceptId: c.id, itemId: c.id, context: "review", response: {}, autoResult: "self-graded", rating: "good",
    });
    expect(item!.fsrsState.reps).toBe(1);
  });

  it("keeps ids unique and checks related concepts and modules", () => {
    const a = service.addUserConcept({ term: "Dropout variant", definition: "One." });
    const b = service.addUserConcept({ term: "Dropout variant", definition: "Two." });
    expect([a.id, b.id]).toEqual(["user-dropout-variant", "user-dropout-variant-2"]);
    expect(() => service.addUserConcept({ term: "X", definition: "Y", related: ["nope"] })).toThrow(ServiceError);
    expect(() => service.addUserConcept({ term: "X", definition: "Y", moduleId: "nope" })).toThrow(ServiceError);
    expect(() => service.addUserConcept({ term: "  ", definition: "Y" })).toThrow(ServiceError);
    const related = service.addUserConcept({ term: "Z", definition: "Y", related: [content.conceptOrder[0]!], moduleId: "math-vectors" });
    expect(related.related).toEqual([content.conceptOrder[0]]);
  });

  it("lists concepts that still need authoring", () => {
    const c = service.addUserConcept({ term: "Mixup", definition: "Blend two images." });
    expect(needsAuthoring(c)).toBe(true);
  });

  it("deletes a learner-added concept and its review item", () => {
    const c = service.addUserConcept({ term: "Temp", definition: "Temporary." });
    service.deleteUserConcept(c.id);
    expect(store.getUserConcept(c.id)).toBeNull();
    expect(store.getReviewItem(c.id)).toBeNull();
    expect(() => service.deleteUserConcept(c.id)).toThrow(ServiceError);
  });

  it("makes slug ids from any term", () => {
    expect(userConceptId("Café au lait (ML)!")).toBe("user-cafe-au-lait-ml");
    expect(userConceptId("???")).toBe("user-term");
  });
});

describe("flags", () => {
  it("flags a question and marks it resolved", () => {
    const q = content.questions[0]!;
    const flag = service.flag(q.id, "Option B is also right?");
    expect(service.snapshot().flags).toHaveLength(1);
    expect(service.setFlagResolved(flag.id, true).resolved).toBe(true);
    expect(() => service.flag("nope", "x")).toThrow(ServiceError);
  });
});

describe("export and import", () => {
  it("round-trips everything without loss", async () => {
    // Build up some progress of every kind.
    for (const id of lesson.conceptIds) {
      const q = content.questions.find((x) => x.type === "mcq" && x.quickCheck && x.conceptIds.includes(id))!;
      service.recordAnswer({ promptId: q.id, conceptId: id, context: "quick-check", response: { chosenIndex: 1 }, autoResult: "correct", rating: "good" });
    }
    service.completeLesson(lesson.id, 0.8);
    service.addUserConcept({ term: "Mixup", definition: "Blend two images.", notes: "From a paper." });
    service.flag(content.questions[0]!.id, "Confusing");
    await service.updateSettings({ newPerDay: 7, theme: "dark" });
    const exported = service.exportAll();

    // Import into a brand-new store: the export must come back identical.
    const other = openProgressStore(":memory:");
    const otherService = await createProgressService({ store: other, content, clock: createClock(0, () => nowMs) });
    await otherService.importAll(JSON.parse(JSON.stringify(exported)));
    const again = otherService.exportAll();
    expect(again).toEqual(exported);
    other.close();
  });

  it("rejects an invalid file without changing anything", async () => {
    service.addUserConcept({ term: "Keep me", definition: "Still here." });
    const before = service.exportAll();
    await expect(service.importAll({ app: "something-else" })).rejects.toThrow();
    await expect(service.importAll({ ...before, reviewItems: [{ itemId: "x" }] })).rejects.toThrow();
    expect(service.exportAll()).toEqual(before);
  });

  it("replaces existing progress on import", async () => {
    const empty = service.exportAll();
    service.addUserConcept({ term: "Gone after import", definition: "..." });
    await service.importAll(empty);
    expect(store.listUserConcepts()).toEqual([]);
  });
});

describe("reset progress", () => {
  it("clears learning progress but keeps learner-added concepts and settings", async () => {
    service.completeLesson(lesson.id, 1);
    const c = service.addUserConcept({ term: "Mine", definition: "Kept." });
    await service.updateSettings({ newPerDay: 3 });
    service.resetProgress();

    const snap = service.snapshot();
    expect(snap.lessons).toEqual([]);
    expect(snap.reviewItems.map((i) => i.itemId)).toEqual([c.id]); // re-queued as new
    expect(snap.userConcepts).toHaveLength(1);
    expect(snap.settings.newPerDay).toBe(3);
  });
});

describe("daily backups", () => {
  const at = (day: string) => new Date(`${day}T10:00:00`);

  it("creates today's backup once and keeps the newest 7", () => {
    const existing = ["progress-2026-10-25.db", "progress-2026-10-26.db", "progress-2026-10-27.db", "progress-2026-10-28.db",
      "progress-2026-10-29.db", "progress-2026-10-30.db", "progress-2026-10-31.db", "notes.txt"];
    expect(planBackups(existing, at("2026-11-01"))).toEqual({
      create: "progress-2026-11-01.db",
      remove: ["progress-2026-10-25.db"],
    });
    expect(planBackups([...existing, "progress-2026-11-01.db"], at("2026-11-01")).create).toBeNull();
    expect(planBackups([], at("2026-11-01"))).toEqual({ create: "progress-2026-11-01.db", remove: [] });
  });

  it("writes a real snapshot that opens as a progress store", () => {
    tempDir = mkdtempSync(join(tmpdir(), "backprop-backup-"));
    const dbPath = join(tempDir, "progress.db");
    const fileStore = openProgressStore(dbPath);
    fileStore.updateSettings({ newPerDay: 9 });
    for (let d = 1; d <= 9; d++) {
      writeFileSync(join(tempDir, "old.txt"), "unrelated"); // other files are left alone
      runDailyBackup(fileStore, join(tempDir, "backups"), at(`2026-11-${String(d).padStart(2, "0")}`));
    }
    const files = readdirSync(join(tempDir, "backups")).sort();
    expect(files).toHaveLength(7);
    expect(files[0]).toBe("progress-2026-11-03.db");
    expect(existsSync(join(tempDir, "old.txt"))).toBe(true);

    const restored = openProgressStore(join(tempDir, "backups", files[6]!));
    expect(restored.getSettings().newPerDay).toBe(9);
    restored.close();
    fileStore.close();
  });
});
