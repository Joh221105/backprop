# CLAUDE.md

Backprop is a local, offline study app for AI/ML/CV concepts. **docs/PRD.md is the source of truth.** Log every judgment call as one line in `docs/DECISIONS.md`.

## Status

- **Phase 1 (Foundation): done, awaiting review.** Content schema, progress store, FSRS scheduler, validator, one sample concept (`cosine-similarity`).
- Next: Phase 2 (vertical slice). Write Modules 1 and 13 in full and build Learn mode, MCQ checks, both flashcard modes, the daily review and a basic dashboard. There is no UI yet.
- `source-notes/` holds the learner's original notes, unedited: `tech_and_ml_notes.md`, `computer_vision_glossary.md`, `extra_terms.tsv`. Never modify them. Copy entries verbatim into `notesOriginal`, and apply the PRD's Accuracy corrections through `notesCorrection`.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (needs Node 24+) |
| `npm test` | Run all unit tests (Vitest) |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run validate` | Validate `content/` (exit 1 on errors) |
| `npm run validate:strict` | Same, but planned-but-unwritten concepts are errors (final acceptance) |
| `npm run validate:broken` | Run the validator on the deliberately broken fixture (should FAIL) |
| `npm run validate -- --dir <path>` | Validate any content folder. `--quiet` hides warnings |
| `npm run schema` | Regenerate `content/schema/*.json` for editor autocomplete after changing `src/schema/content.ts` |
| `npm run seed` | Validate content and create an empty `data/progress.db` (never overwrites) |
| `npm run check` | typecheck + test + validate. Run this before finishing any task |

On this Windows machine, Node 26 is a portable install at `%LOCALAPPDATA%\Programs\node-v26.13.0-win-x64`, added to the user PATH. Shells opened before the install may need `export PATH="$LOCALAPPDATA/Programs/node-v26.13.0-win-x64:$PATH"`.

The scheduler is created with `await createScheduler(config)` (ts-fsrs v6 loads its model asynchronously). After that, `scheduler.schedule(item, rating, now)` is synchronous and pure.

Scripts are plain `.ts` run by Node's type stripping, so use only erasable TypeScript: no `enum`, `namespace` or constructor parameter properties. Imports use the `.ts` extension.

## Layout

```
content/                 read-only course content (versioned)
  curriculum.yaml        Parts, Modules, and each module's `planned` concept ids in teaching order
  collisions.yaml        term-collision groups (one word, several concepts)
  analogies.json         recurring anchor analogies
  modules/NN-name.yaml   one per module: lessons, concepts, flashcards, questions
  schema/                generated JSON Schemas (npm run schema), not content
src/schema/              Zod schemas: content.ts (content), progress.ts (learner data)
src/core/                pure functions, no I/O: srs/scheduler.ts, validate/, text.ts
src/content/loader.ts    reads content files from disk
src/progress/            SQLite progress store + append-only migrations
scripts/                 validate-content, seed, generate-json-schema
tests/unit/              Vitest tests
tests/fixtures/broken/   deliberately broken content the validator must reject
data/                    (gitignored) progress.db; override with BACKPROP_DATA_DIR
```

Rules: content and progress never mix. Progress refers to content only by id. Never hardcode content in UI. The scheduler, matching and validator stay pure, with tests.

## Adding content

1. Add the concept id to its module's `planned` list in `content/curriculum.yaml`, in teaching order. Prerequisites and bridge targets must come earlier: an earlier position in the same module, an earlier module in the same Part, or a Part listed in `after`. Part 6 builds on nothing outside itself.
2. In `content/modules/NN-name.yaml`, add the concept to a lesson's `conceptIds` (same order as `planned`), then add the concept itself. Follow `cosine-similarity` in `01-vectors-and-matrices.yaml` as the model.
3. Add the minimum content (PRD: Minimum content per concept):
   - **Glossary:** 2 flashcards, 1 MCQ, 1 typed recall.
   - **Core:** 2+ flashcards, 2 MCQs, 1 typed recall, 1 scenario (or `skipScenario: "<reason>"`), 1 explain with a 3 to 5 point rubric.
   - Exactly one MCQ per concept has `quickCheck: true`.
   - Add a compare card for each `compareWith` link.
4. **Hard concepts:** fill both `simpleExplanation` and `deepExplanation`. **Basic concepts:** set `simpleExplanation: null`.
5. **Prerequisites:** if the concept has any, add 1 to 3 `bridges`.
6. **Term collisions:** if the term collides with another concept, declare a group in `collisions.yaml`, add `disambiguation` to each member, and add a compare card.
7. **Source notes:** apply every PRD Accuracy correction via `notesCorrection`.
8. Run `npm run validate`. Warnings about planned-but-unwritten concepts are expected until their Part is written.

Write content one Part per batch. After each batch, run the validator and give a short report: concept counts and corrections applied.
