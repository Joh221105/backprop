/**
 * Reads content files from disk into RawFile objects for the validator.
 * This is the only part of content handling that touches the file system.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse as parseYaml } from "yaml";
import type { RawFile } from "../core/validate/index.ts";

/** Problems reading or parsing a file, before schema checks can even run. */
export interface LoadProblem {
  file: string;
  message: string;
}

export interface LoadResult {
  files: RawFile[];
  problems: LoadProblem[];
}

/** Recursively read every .yaml, .yml and .json file under `contentDir`. */
export function loadContentDir(contentDir: string): LoadResult {
  const files: RawFile[] = [];
  const problems: LoadProblem[] = [];

  for (const absolute of listFiles(contentDir)) {
    const path = relative(contentDir, absolute).split(sep).join("/");
    if (!/\.(ya?ml|json)$/i.test(path)) continue;
    // Generated JSON Schemas for editor support are not content.
    if (path.startsWith("schema/")) continue;

    try {
      const text = readFileSync(absolute, "utf8");
      // `merge: true` allows YAML merge keys (<<: *anchor) to reuse shared fields.
      const data = path.endsWith(".json") ? JSON.parse(text) : parseYaml(text, { merge: true });
      files.push({ path, data });
    } catch (err) {
      problems.push({ file: path, message: err instanceof Error ? err.message : String(err) });
    }
  }
  return { files, problems };
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = join(dir, entry.name);
      return entry.isDirectory() ? listFiles(full) : [full];
    })
    .sort();
}
