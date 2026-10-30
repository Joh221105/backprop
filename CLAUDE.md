# CLAUDE.md

Backprop is a local, offline study app for AI/ML/CV concepts. **docs/PRD.md is the source of truth.** Log every judgment call as one line in `docs/DECISIONS.md`.

## Status

- **Phase 1 (Foundation): done.** Content schema, progress store, FSRS scheduler, validator.
- **Phase 2 (Vertical slice): done.**
  - Content: Module 1 (Vectors and matrices) and Module 13 (Digital images), 30 concepts.
  - App: Learn mode with quick checks and end-of-lesson checks, MCQ and scenario questions, flashcards (review and free browse), daily review session, basic dashboard, and a dev-only time-travel clock.
  - The gate is tested two ways: in `tests/unit/service.test.ts`, and in a real browser with `npm run e2e`.
- **Phase 3 (Full feature set): done, awaiting review.**
  - All four question types: typed recall with tolerant matching, and explain with rubric self-grading.
  - Glossary search (typo-tolerant) and an A to Z index.
  - Add-a-term, with a "Needs authoring" list.
  - Settings: caps, retention, theme, font size.
  - Export, import and reset (confirmation word RESET).
  - Daily auto-backup to `data/backups/`, keeping 7.
  - Flag button and flagged-content page.
  - Automated WCAG AA contrast test. `npm run e2e` now also covers Phase 3 features.
- **Phase 4 batch 1 (Part 1: Math toolkit): done, spot-checked.** Modules 1-3 (40 concepts).
- **Phase 4 batch 2 (Part 2: ML foundations): done, spot-checked.** Modules 4-7 (82 concepts).
- **Phase 4 batch 3 (Part 3: Deep learning): done, spot-checked.** Modules 8-12 (100 concepts).
- **Phase 4 batch 4 (Part 4: Computer vision): done, spot-checked.** Modules 13-20 (157 concepts).
- **Phase 4 batch 5 (Part 5: Language, agents and generative AI): done, spot-checked.** Modules 21-25 (94 concepts).
- **Phase 4 batch 6 (Part 6: Computing foundations): done, spot-checked.** Modules 26-29 (123 concepts). Part 6 is an independent track: it may not build on Parts 1-5.
- **Phase 4 batch 7 (Part 7: ML systems and MLOps): done, awaiting the learner's spot-check.** Modules 30-33 (63 concepts). All 659 planned concepts are written; `npm run validate:strict` passes.
- **Phase 5 (Visuals and polish): done.** All 26 required visuals (36 concept ids), activity heatmap, visual checks in `npm run e2e`.
- **Next:** learner feedback and refinements. Content edits follow the "Adding content" checklist and must keep `validate:strict` green. Then Part 6 (computing, any time before Part 7) and Part 7. Writer brief template: one agent per module, then fact-check agents. One Part per batch, in curriculum order (Part 6 any time before Part 7). After each batch: validator green, an independent fact-check pass, a short batch report, then the learner spot-checks about 10% before the next batch.
- The full curriculum map (659 planned ids) and all 20 term-collision groups are in `content/`.
- `source-notes/` holds the learner's original notes, unedited: `tech_and_ml_notes.md`, `computer_vision_glossary.md`, `extra_terms.tsv`. Never modify them. Copy entries verbatim into `notesOriginal` (TSV entries as `Term: note`), and apply the PRD's Accuracy corrections through `notesCorrection`.

## Rules from the user

- **No admin rights.** Never install anything system-wide or anything that needs elevation (no winget/MSI, no global npm). Project-local `npm install` is fine. Use tools already on the machine, e.g. built-in Microsoft Edge for headless screenshots.
- Commits: no Claude co-author or attribution trailer. Keep commits few and logically grouped.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (needs Node 24+) |
| `npm start` | Build the UI and serve the app at http://localhost:5173 (offline) |
| `npm run dev` | Dev server with hot reload and the time-travel panel on the dashboard |
| `npm run build` / `npm run serve` | Build the UI / serve an existing build |
| `npm test` | Run all unit tests (Vitest) |
| `npm run e2e` | Browser end-to-end check of the Phase 2 gate (uses installed Chrome/Edge; throwaway data) |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run validate` | Validate `content/` (exit 1 on errors) |
| `npm run validate:strict` | Same, but planned-but-unwritten concepts are errors (final acceptance) |
| `npm run validate:broken` | Run the validator on the deliberately broken fixture (should FAIL) |
| `npm run validate -- --dir <path>` | Validate any content folder. `--quiet` hides warnings |
| `npm run schema` | Regenerate `content/schema/*.json` for editor autocomplete after changing `src/schema/content.ts` |
| `npm run report` | Content batch report: counts per module, notes corrections, collision coverage, forward mentions |
| `npm run seed` | Validate content and create an empty `data/progress.db` (never overwrites) |
| `npm run check` | typecheck + test + validate. Run this before finishing any task |

`PORT` and `BACKPROP_DATA_DIR` override the port and the progress folder.

On this Windows machine, Node 26 is a portable install at `%LOCALAPPDATA%\Programs\node-v26.13.0-win-x64`, added to the user PATH. Shells opened before the install may need `export PATH="$LOCALAPPDATA/Programs/node-v26.13.0-win-x64:$PATH"`.

The scheduler is created with `await createScheduler(config)` (ts-fsrs v6 loads its model asynchronously). After that, `scheduler.schedule(item, rating, now)` is synchronous and pure.

Scripts are plain `.ts` run by Node's type stripping, so use only erasable TypeScript: no `enum`, `namespace` or constructor parameter properties. Imports use the `.ts` (or `.tsx`) extension.

## Layout

```
content/                 read-only course content (versioned)
  curriculum.yaml        Parts, Modules, and each module's `planned` concept ids in teaching order
  collisions.yaml        term-collision groups (one word, several concepts)
  analogies.json         recurring anchor analogies
  modules/NN-name.yaml   one per module: lessons, concepts, flashcards, questions
  schema/                generated JSON Schemas (npm run schema), not content
src/schema/              Zod schemas: content.ts (content), progress.ts (learner data)
src/core/                pure functions, no I/O, shared by server and browser:
  srs/                   scheduler.ts (FSRS), labels.ts (mastered/weak/status)
  validate/              content validator
  content/               bundle.ts (content -> one JSON bundle), lookup.ts (prompts, pairs)
  review/                queue.ts (daily queue), prompts.ts (rotation), lesson-check.ts, day.ts
  term-links.ts          auto-linking of terms in explanations; markdown.ts, text.ts
src/content/loader.ts    reads content files from disk
src/progress/            SQLite progress store + append-only migrations
src/server/              main.ts (HTTP + static/Vite), api.ts (routes), service.ts (all progress writes), clock.ts
src/core/matching.ts     typed-recall matching (tolerant), recall and rubric ratings
src/core/search.ts       glossary search (typo-tolerant)
src/core/content/user-concepts.ts  learner-added concepts merged into the bundle
src/progress/backup.ts   daily backups (keep 7)
src/web/                 React UI: pages/, components/, state.tsx, router.ts (hash routes), styles.css
scripts/                 validate-content, seed, generate-json-schema, e2e-gate
tests/unit/              Vitest tests
tests/fixtures/broken/   deliberately broken content the validator must reject
data/                    (gitignored) progress.db; override with BACKPROP_DATA_DIR
```

Rules: content and progress never mix. Progress refers to content only by id. Never hardcode content in UI. The scheduler, matching and validator stay pure, with tests. All progress writes go through `src/server/service.ts`.

## Adding content

1. Add the concept id to its module's `planned` list in `content/curriculum.yaml`, in teaching order. Prerequisites and bridge targets must come earlier: an earlier position in the same module, an earlier module in the same Part, or a Part listed in `after`. Part 6 builds on nothing outside itself, and Parts 1-5 cannot build on Part 6 (use `related` instead).
2. In `content/modules/NN-name.yaml`, add the concept to a lesson's `conceptIds` (same order as `planned`), then add the concept itself. Modules 1 and 13 are the reference for quality, format and id conventions.
3. Add the minimum content (PRD: Minimum content per concept):
   - **Glossary:** 2 flashcards, 1 MCQ, 1 typed recall.
   - **Core:** 2+ flashcards, 2 MCQs, 1 typed recall, 1 scenario (or `skipScenario: "<reason>"`), 1 explain with a 3 to 5 point rubric.
   - Exactly one MCQ per concept has `quickCheck: true`, and it tests only that concept.
   - Add a compare card for each `compareWith` link.
   - At least one question per lesson tests a bridge.
4. **Hard concepts:** fill both `simpleExplanation` and `deepExplanation`. **Basic concepts:** set `simpleExplanation: null`.
5. **Prerequisites:** if the concept has any, add 1 to 3 `bridges`.
6. **Term collisions:** if the term collides with another concept, declare a group in `collisions.yaml`, add `disambiguation` to each member, and add a compare card.
7. **Source notes:** apply every PRD Accuracy correction via `notesCorrection`.
8. **Formatting:** markdown + KaTeX (`$...$` inline, `$$...$$` display). Never use `$` for money. Use YAML block scalars (`|`) for long text.
9. Run `npm run validate`. Warnings about planned-but-unwritten concepts are expected until their Part is written.

Write content one Part per batch. After each batch, run the validator and give a short report: concept counts and corrections applied. Then have an independent pass check every answer key and every number.

## Visuals

`src/web/components/Visual.tsx` maps concept ids to lazily loaded widgets in `src/web/components/widgets/` (36 concept ids, all 26 PRD-required visuals). Formulas (`visual.kind: formula`) render automatically; diagram/interactive specs render only once a widget is registered. To add one: create `<Thing>Widget.tsx` (or `Diagram.tsx`) using only theme tokens, keyboard-operable controls and an aria-label; put styles in a prefixed group stylesheet; register it with `widget(() => import(...), "Name")` in `Visual.tsx`. `npm run e2e` opens every registered visual and fails on page errors.
