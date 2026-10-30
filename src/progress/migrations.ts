/**
 * Progress database migrations. Entry N upgrades the database from version
 * N-1 to N (tracked with SQLite's PRAGMA user_version).
 *
 * Never edit a migration that has shipped; append a new one instead, so
 * existing progress files upgrade cleanly.
 *
 * Each row stores the full record as validated JSON in `data`. A few fields
 * are copied into real columns only where the app needs to query or sort.
 */
export const MIGRATIONS: string[] = [
  // 1: initial tables
  `
  CREATE TABLE review_items (
    item_id TEXT PRIMARY KEY,   -- concept id, or compare:<idA>+<idB>
    due     TEXT NOT NULL,      -- ISO timestamp, copied from data for sorting
    data    TEXT NOT NULL       -- ReviewItem JSON
  );
  CREATE INDEX review_items_due ON review_items (due);

  CREATE TABLE attempts (
    id         TEXT PRIMARY KEY,
    concept_id TEXT NOT NULL,
    timestamp  TEXT NOT NULL,
    data       TEXT NOT NULL    -- Attempt JSON
  );
  CREATE INDEX attempts_concept ON attempts (concept_id);
  CREATE INDEX attempts_time ON attempts (timestamp);

  CREATE TABLE user_concepts (
    id   TEXT PRIMARY KEY,
    data TEXT NOT NULL          -- UserConcept JSON
  );

  CREATE TABLE flags (
    id   TEXT PRIMARY KEY,
    data TEXT NOT NULL          -- Flag JSON
  );

  CREATE TABLE settings (
    id   INTEGER PRIMARY KEY CHECK (id = 1),  -- single row
    data TEXT NOT NULL                        -- Settings JSON
  );
  `,

  // 2: finished lessons
  `
  CREATE TABLE lesson_progress (
    lesson_id TEXT PRIMARY KEY,
    data      TEXT NOT NULL     -- LessonProgress JSON
  );
  `,
];
