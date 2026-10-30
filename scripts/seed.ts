/**
 * seed: validates content and creates an empty progress store if none exists.
 * Safe to run repeatedly; it never deletes or overwrites existing progress.
 *
 *   npm run seed
 *
 * The data folder defaults to ./data and can be changed with BACKPROP_DATA_DIR.
 */
import { existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadContentDir } from "../src/content/loader.ts";
import { validateContent } from "../src/core/validate/index.ts";
import { openProgressStore } from "../src/progress/store.ts";

const contentDir = resolve("content");
const { files, problems } = loadContentDir(contentDir);
const report = validateContent(files);
if (problems.length > 0 || !report.ok) {
  console.error("Content is invalid. Run `npm run validate` for details.");
  process.exit(1);
}
console.log(`Content OK: ${report.stats.concepts} concepts.`);

const dataDir = resolve(process.env.BACKPROP_DATA_DIR ?? "data");
mkdirSync(dataDir, { recursive: true });
const dbPath = join(dataDir, "progress.db");
const existed = existsSync(dbPath);

const store = openProgressStore(dbPath);
const settings = store.getSettings();
console.log(
  `${existed ? "Opened existing" : "Created empty"} progress store at ${dbPath} ` +
    `(schema v${store.schemaVersion()}, ${store.listReviewItems().length} review items, ` +
    `${settings.newPerDay} new/day, retention ${settings.targetRetention}).`,
);
store.close();
