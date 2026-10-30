/**
 * validate-content: checks every content file against the PRD's rules.
 *
 *   npm run validate                               # validate content/
 *   npm run validate -- --dir tests/fixtures/broken
 *   npm run validate -- --strict                   # unwritten planned concepts become errors
 *
 * Exits with code 1 if there are any errors, so CI and the build stop.
 */
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { loadContentDir } from "../src/content/loader.ts";
import { validateContent, type Issue } from "../src/core/validate/index.ts";

const { values } = parseArgs({
  options: {
    dir: { type: "string", default: "content" },
    strict: { type: "boolean", default: false },
    quiet: { type: "boolean", default: false }, // hide warnings
  },
});

const contentDir = resolve(values.dir);
console.log(`Validating ${contentDir}${values.strict ? " (strict)" : ""}\n`);

const { files, problems } = loadContentDir(contentDir);
const report = validateContent(files, { strict: values.strict });

// Files that could not even be parsed count as errors too.
const errors: Issue[] = [
  ...problems.map((p): Issue => ({ level: "error", code: "parse", message: p.message, file: p.file })),
  ...report.errors,
];

const print = (issue: Issue) => {
  const where = issue.file ? `${issue.file}: ` : "";
  console.log(`  ${issue.level === "error" ? "✗" : "!"} [${issue.code}] ${where}${issue.message}`);
};

if (errors.length > 0) {
  console.log(`Errors (${errors.length}):`);
  errors.forEach(print);
  console.log();
}
if (report.warnings.length > 0 && !values.quiet) {
  console.log(`Warnings (${report.warnings.length}):`);
  report.warnings.forEach(print);
  console.log();
}

const { stats } = report;
console.log(
  `${stats.files} files, ${stats.concepts} concepts, ${stats.flashcards} flashcards, ${stats.questions} questions.`,
);
if (errors.length > 0) {
  console.log(`FAILED with ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`PASSED${report.warnings.length ? ` with ${report.warnings.length} warning(s)` : ""}.`);
