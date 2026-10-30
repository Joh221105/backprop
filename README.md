# Backprop

**Backprop: An Interactive Guide to AI, Machine Learning and Computer Vision.** A local, offline study app: textbook, knowledge checks, flashcards and spaced repetition. The spec is in [docs/PRD.md](docs/PRD.md).

## Stack

- TypeScript on Node 24+, with no build step for scripts (Node runs `.ts` directly). The UI will be React + Vite, served by one local Node process (`npm start`, from Phase 2).
- Content is YAML in `content/`, validated by Zod schemas (`src/schema/content.ts`) and `npm run validate`.
- Progress is a local SQLite file (`data/progress.db`, via built-in `node:sqlite`), fully separate from content.
- Spaced repetition uses FSRS-7 (`ts-fsrs` v6) behind `scheduler.schedule(item, rating, now)`. Tests run on Vitest.
- Why: a single language end to end, fully offline, no native modules to compile, and it runs on macOS, Windows and Linux. Tauri, Electron and a Python backend were considered and rejected (see `docs/DECISIONS.md`).

## Quick start

```sh
npm install
npm start         # build and open http://localhost:5173 (works offline)
npm run check     # typecheck + tests + content validation
```

See [CLAUDE.md](CLAUDE.md) for all commands and how to add content.
