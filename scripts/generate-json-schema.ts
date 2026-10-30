/**
 * Writes JSON Schema files to content/schema/ from the Zod content schema.
 * Editors with the YAML language server (e.g. VS Code's YAML extension) use
 * them for autocomplete and inline errors while writing content.
 *
 *   npm run schema      # re-run after changing src/schema/content.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { z } from "zod";
import { CollisionsFile, CurriculumFile, ModuleFile } from "../src/schema/content.ts";

const outDir = resolve("content/schema");
mkdirSync(outDir, { recursive: true });

const schemas = {
  "module.schema.json": ModuleFile,
  "curriculum.schema.json": CurriculumFile,
  "collisions.schema.json": CollisionsFile,
};

for (const [name, schema] of Object.entries(schemas)) {
  // "input" describes what authors write (fields with defaults are optional).
  const json = z.toJSONSchema(schema, { io: "input" });
  writeFileSync(join(outDir, name), JSON.stringify(json, null, 2) + "\n");
  console.log(`wrote content/schema/${name}`);
}
