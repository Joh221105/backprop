/**
 * Progress store: the learner's own data in a local SQLite file.
 *
 * It is completely separate from content/. It never reads or writes content
 * files, and it refers to content only by stable string ids. Replacing every
 * content file therefore can't lose any progress.
 *
 * Uses Node's built-in `node:sqlite`, so there is no native module to compile.
 * Every row is checked with the Zod schemas in src/schema/progress.ts on the
 * way in and on the way out.
 */
import { DatabaseSync } from "node:sqlite";
import {
  Attempt,
  type AttemptInput,
  DEFAULT_SETTINGS,
  Flag,
  LessonProgress,
  ReviewItem,
  Settings,
  UserConcept,
} from "../schema/progress.ts";
import { MIGRATIONS } from "./migrations.ts";

export interface ProgressStore {
  // Review items (one per scheduled concept or compare pair)
  getReviewItem(itemId: string): ReviewItem | null;
  putReviewItem(item: ReviewItem): void;
  listReviewItems(): ReviewItem[];
  /** Items due at or before `now`, most overdue first. */
  listDueItems(now: Date): ReviewItem[];

  // Attempts (every answer given)
  addAttempt(attempt: AttemptInput): void;
  /** Attempts in time order, optionally for one concept and/or since a time. */
  listAttempts(filter?: { conceptId?: string; since?: Date }): Attempt[];

  // Finished lessons
  getLessonProgress(lessonId: string): LessonProgress | null;
  putLessonProgress(progress: LessonProgress): void;
  listLessonProgress(): LessonProgress[];

  // Learner-added concepts
  putUserConcept(concept: UserConcept): void;
  getUserConcept(id: string): UserConcept | null;
  listUserConcepts(): UserConcept[];
  deleteUserConcept(id: string): void;

  // Flagged questions and cards
  addFlag(flag: Flag): void;
  listFlags(): Flag[];

  // Settings
  getSettings(): Settings;
  updateSettings(patch: Partial<Settings>): Settings;

  /** Run several writes atomically: all of them happen, or none. */
  transaction<T>(fn: () => T): T;

  /** Schema version of the open database (for diagnostics and export). */
  schemaVersion(): number;
  close(): void;
}

/**
 * Open (or create) the progress database at `path`. Use ":memory:" in tests.
 * Pending migrations run automatically.
 */
export function openProgressStore(path: string): ProgressStore {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  migrate(db);

  const json = (value: unknown) => JSON.stringify(value);

  return {
    // --- Review items -------------------------------------------------------
    getReviewItem(itemId) {
      const row = db.prepare("SELECT data FROM review_items WHERE item_id = ?").get(itemId) as Row | undefined;
      return row ? ReviewItem.parse(JSON.parse(row.data)) : null;
    },
    putReviewItem(item) {
      const valid = ReviewItem.parse(item);
      db.prepare(
        `INSERT INTO review_items (item_id, due, data) VALUES (?, ?, ?)
         ON CONFLICT(item_id) DO UPDATE SET due = excluded.due, data = excluded.data`,
      ).run(valid.itemId, valid.due, json(valid));
    },
    listReviewItems() {
      const rows = db.prepare("SELECT data FROM review_items ORDER BY item_id").all() as unknown as Row[];
      return rows.map((r) => ReviewItem.parse(JSON.parse(r.data)));
    },
    listDueItems(now) {
      const rows = db
        .prepare("SELECT data FROM review_items WHERE due <= ? ORDER BY due")
        .all(now.toISOString()) as unknown as Row[];
      return rows.map((r) => ReviewItem.parse(JSON.parse(r.data)));
    },

    // --- Attempts -------------------------------------------------------------
    addAttempt(attempt) {
      const valid = Attempt.parse(attempt);
      db.prepare("INSERT INTO attempts (id, concept_id, timestamp, data) VALUES (?, ?, ?, ?)").run(
        valid.id,
        valid.conceptId,
        valid.timestamp,
        json(valid),
      );
    },
    listAttempts(filter = {}) {
      const where: string[] = [];
      const params: string[] = [];
      if (filter.conceptId) {
        where.push("concept_id = ?");
        params.push(filter.conceptId);
      }
      if (filter.since) {
        where.push("timestamp >= ?");
        params.push(filter.since.toISOString());
      }
      const sql = `SELECT data FROM attempts ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY timestamp`;
      const rows = db.prepare(sql).all(...params) as unknown as Row[];
      return rows.map((r) => Attempt.parse(JSON.parse(r.data)));
    },

    // --- Finished lessons --------------------------------------------------------
    getLessonProgress(lessonId) {
      const row = db.prepare("SELECT data FROM lesson_progress WHERE lesson_id = ?").get(lessonId) as Row | undefined;
      return row ? LessonProgress.parse(JSON.parse(row.data)) : null;
    },
    putLessonProgress(progress) {
      const valid = LessonProgress.parse(progress);
      db.prepare(
        `INSERT INTO lesson_progress (lesson_id, data) VALUES (?, ?)
         ON CONFLICT(lesson_id) DO UPDATE SET data = excluded.data`,
      ).run(valid.lessonId, json(valid));
    },
    listLessonProgress() {
      const rows = db.prepare("SELECT data FROM lesson_progress ORDER BY lesson_id").all() as unknown as Row[];
      return rows.map((r) => LessonProgress.parse(JSON.parse(r.data)));
    },

    // --- Learner-added concepts ---------------------------------------------------
    putUserConcept(concept) {
      const valid = UserConcept.parse(concept);
      db.prepare(
        `INSERT INTO user_concepts (id, data) VALUES (?, ?)
         ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
      ).run(valid.id, json(valid));
    },
    getUserConcept(id) {
      const row = db.prepare("SELECT data FROM user_concepts WHERE id = ?").get(id) as Row | undefined;
      return row ? UserConcept.parse(JSON.parse(row.data)) : null;
    },
    listUserConcepts() {
      const rows = db.prepare("SELECT data FROM user_concepts ORDER BY id").all() as unknown as Row[];
      return rows.map((r) => UserConcept.parse(JSON.parse(r.data)));
    },
    deleteUserConcept(id) {
      db.prepare("DELETE FROM user_concepts WHERE id = ?").run(id);
    },

    // --- Flags ------------------------------------------------------------------
    addFlag(flag) {
      const valid = Flag.parse(flag);
      db.prepare("INSERT INTO flags (id, data) VALUES (?, ?)").run(valid.id, json(valid));
    },
    listFlags() {
      const rows = db.prepare("SELECT data FROM flags ORDER BY id").all() as unknown as Row[];
      return rows.map((r) => Flag.parse(JSON.parse(r.data)));
    },

    // --- Settings -----------------------------------------------------------------
    getSettings() {
      const row = db.prepare("SELECT data FROM settings WHERE id = 1").get() as Row | undefined;
      // Missing keys fall back to defaults, so new settings can be added later.
      return Settings.parse({ ...DEFAULT_SETTINGS, ...(row ? JSON.parse(row.data) : {}) });
    },
    updateSettings(patch) {
      const next = Settings.parse({ ...this.getSettings(), ...patch });
      db.prepare(
        `INSERT INTO settings (id, data) VALUES (1, ?)
         ON CONFLICT(id) DO UPDATE SET data = excluded.data`,
      ).run(json(next));
      return next;
    },

    transaction(fn) {
      db.exec("BEGIN");
      try {
        const result = fn();
        db.exec("COMMIT");
        return result;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },

    schemaVersion() {
      return currentVersion(db);
    },
    close() {
      db.close();
    },
  };
}

/** Every table keeps the full record as JSON in a `data` column. node:sqlite returns untyped rows. */
interface Row {
  data: string;
}

function currentVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  return row.user_version;
}

/** Run every migration newer than the database's version, each in a transaction. */
function migrate(db: DatabaseSync): void {
  const from = currentVersion(db);
  for (let version = from + 1; version <= MIGRATIONS.length; version++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[version - 1]!);
      db.exec(`PRAGMA user_version = ${version}`);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
}
