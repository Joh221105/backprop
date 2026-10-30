# Decisions

One line per judgment call. Newest at the bottom of each phase.

## Phase 1: Foundation

- Stack: TypeScript, React + Vite UI (Phase 2+), one local Node server, built-in `node:sqlite` for progress, Zod schema, `ts-fsrs`, Vitest.
- Rejected Tauri/Electron (heavier toolchain; a responsive local web app already covers the 360 px requirement) and a Python backend (two languages; matching logic would be split).
- Node is the only runtime; `.ts` files run directly via Node's built-in type stripping, so no build step or `tsx` for scripts.
- PRD renamed from `docs/AI & CV Interactive Textbook PRD.md` to `docs/PRD.md` to match the PRD's handoff instructions.
- Source notes arrived at the repo root; moved them unedited into `source-notes/` as the PRD's handoff section specifies.
- `notesOriginal` holds the full note entry verbatim (multi-line), minus trailing whitespace. The cosine-similarity sample now uses the real note, which is accurate, so `notesCorrection` stays null.
- `extra_terms.tsv` is not strict TSV (entries continue on `- ` lines), so notes are read by hand per batch rather than parsed by a script.
- Content files are YAML (one per module) instead of JSON, so markdown and KaTeX backslashes need no escaping. Field names match the PRD exactly.
- YAML merge keys (`<<: *anchor`) are allowed in content files to cut repetition.
- Parts and Modules live in one `content/curriculum.yaml` rather than in each module file, so the full map exists before modules are written.
- Each module lists its `planned` concept ids in teaching order. References to planned-but-unwritten concepts are warnings; unknown ids are errors; `--strict` makes the warnings errors.
- A concept must be in its module's `planned` list, and teaching order must match planned order, so planned order can stand in for unwritten concepts in ordering checks.
- Parts declare `after: [...]`. Prerequisites may only point into the same Part or a Part listed (transitively) in `after`. Part 6 lists none, Part 7 lists Parts 5 and 6.
- Bridge targets must also come earlier (PRD rule), even for a "contrasts" bridge; so `euclidean-distance` is planned before `cosine-similarity`.
- Module 1 planned order is provisional and will be finalised in the Part 1 content batch.
- Minimum counts follow the PRD table, not the worked example: core concepts need 2 MCQs (the example said 1).
- Exactly one MCQ per concept has `quickCheck: true`; a quick-check MCQ must test exactly one concept.
- "Scenario where a choice exists" is enforced for core concepts unless the concept sets `skipScenario: "<reason>"`.
- Compare cards do not count toward a concept's 2-flashcard minimum. A question tagged with several concepts counts toward each.
- Typed recall minimum is met by either `recall_term` or `recall_definition`.
- MCQ and scenario questions have exactly 4 options. "Exactly one correct option" is enforced structurally by a single `correctIndex` plus unique option text.
- Basic concepts must have `simpleExplanation: null` (one explanation, in `deepExplanation`).
- Added a `disambiguation` field to Concept, required on every member of a collision group in `content/collisions.yaml`.
- A collision group passes when each written member appears in a compare card with another member (not one card per possible pair: Kernel alone would need 15).
- Term matching for duplicates ignores case, accents, punctuation and hyphens (`normalizeTerm`), so "LoRA" and "LoRa" must be a declared collision.
- Lessons outside 3 to 8 concepts are a warning, not an error, because lessons fill in gradually.
- Bridge relations are `extends`, `fixes-flaw-in`, `special-case-of`, `contrasts` (the PRD's four).
- Flashcard and question ids share one id space, because an Attempt refers to either.
- Compare-pair review items use id `compare:<idA>+<idB>` with the ids sorted.
- Progress rows store full validated JSON in a `data` column, plus a few indexed columns (due, concept id, timestamp) for queries.
- Progress schema version is tracked with SQLite `PRAGMA user_version`; migrations are append-only.
- Data folder defaults to `./data` (gitignored), overridable with `BACKPROP_DATA_DIR`.
- Added a `Flag` progress entity now (PRD lists flags as progress) so the schema is complete before Phase 3.
- `UserConcept` makes everything except id, term and definition optional, and adds `moduleId` and `notes` for quick adds.
- Settings: `fontScale` multiplier (0.75 to 2) instead of named font sizes.
- Node installed as the official portable zip (v26.13.0, checksum verified) in `%LOCALAPPDATA%\Programs`, on the user PATH, because the admin MSI install was cancelled at the UAC prompt.
- `ts-fsrs` resolved to v6, whose recommended API is the async `DefaultScheduler` (FSRS-7). Used it rather than the deprecated v5-style `fsrs()`/`Card` API, so `createScheduler()` is async; `schedule()` stays sync and pure.
- `SchedulerState` keeps generic fields (state, due, scheduledDays, reps, lapses, lastReview) and puts algorithm-specific memory in an opaque `model` record, so the algorithm can be swapped.
- The library's `cardId` is set to the item id (concept or compare-pair id) instead of a random UUID, keeping `newItem` deterministic and seeding fuzz per item.
- Learning and relearning steps are one 10-minute step each, with the FSRS-7 default `allowModelOverride` on: Again on a new item returns in 10 min; Good on a new item goes straight to Review (about 4.8 days); a lapse goes to Relearning and FSRS-7 may wait up to a day instead of 10 min.
- FSRS's first Good interval is a few days, not 1; we keep standard FSRS and will show the Phase 2 "due next day" gate with a dev-only simulated clock.
- `scheduledDays` is fractional under FSRS-7; "Mastered" compares it directly against 21.
- Fuzz is on by default (spreads due dates); it is derived from item state so `schedule()` stays deterministic. Tests turn it off for exact intervals.
- Maximum interval capped at 3 years.
- "Mastered" = Review state with a scheduled interval of 21+ days; "weak" = 3+ lapses. Display only.
- Answer matching, auto-backup and export/import are deferred to Phase 3 as the PRD phases specify.
