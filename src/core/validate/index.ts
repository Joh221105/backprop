/**
 * Content validator entry point.
 *
 * validateContent() is a pure function: it takes already-read files and
 * returns a report. It never touches the file system, so it is easy to test.
 * scripts/validate-content.ts does the reading and printing.
 *
 * Steps:
 *   1. Check every file against its schema (PRD check: "every file passes the schema").
 *   2. Build an index of everything that parsed.
 *   3. Run each cross-file check in checks.ts.
 */
import type { z } from "zod";
import {
  AnalogiesFile,
  CollisionsFile,
  CurriculumFile,
  ModuleFile,
} from "../../schema/content.ts";
import { ALL_CHECKS } from "./checks.ts";
import type {
  ContentIndex,
  Issue,
  Located,
  RawFile,
  ValidateOptions,
  ValidationReport,
} from "./types.ts";

export type { ContentIndex, Issue, RawFile, ValidateOptions, ValidationReport } from "./types.ts";

/** Fixed file names at the content root. Module files live under modules/. */
export const CURRICULUM_PATH = "curriculum.yaml";
export const COLLISIONS_PATH = "collisions.yaml";
export const ANALOGIES_PATH = "analogies.json";
export const MODULES_DIR = "modules/";

export function validateContent(files: RawFile[], options: ValidateOptions = {}): ValidationReport {
  return validateAndIndex(files, options).report;
}

/**
 * Same as validateContent, but also returns the index of everything that
 * parsed, so the app can build its content bundle without parsing twice.
 * `index` is null when curriculum.yaml is missing or invalid.
 */
export function validateAndIndex(
  files: RawFile[],
  options: ValidateOptions = {},
): { report: ValidationReport; index: ContentIndex | null } {
  const issues: Issue[] = [];

  // --- Step 1: schema checks -------------------------------------------------
  let curriculum: CurriculumFile | null = null;
  let collisions: CollisionsFile = { groups: [] };
  let analogies: AnalogiesFile | null = null;
  const moduleFiles: Located<ModuleFile>[] = [];

  for (const file of files) {
    if (file.path === CURRICULUM_PATH) {
      curriculum = parseWithSchema(CurriculumFile, file, issues);
    } else if (file.path === COLLISIONS_PATH) {
      collisions = parseWithSchema(CollisionsFile, file, issues) ?? collisions;
    } else if (file.path === ANALOGIES_PATH) {
      analogies = parseWithSchema(AnalogiesFile, file, issues);
    } else if (file.path.startsWith(MODULES_DIR)) {
      const parsed = parseWithSchema(ModuleFile, file, issues);
      if (parsed) moduleFiles.push({ value: parsed, file: file.path });
    } else {
      issues.push({
        level: "warning",
        code: "unknown-file",
        message: "File is not part of the content layout and was ignored.",
        file: file.path,
      });
    }
  }

  if (!curriculum) {
    if (!files.some((f) => f.path === CURRICULUM_PATH)) {
      issues.push({
        level: "error",
        code: "missing-file",
        message: `${CURRICULUM_PATH} is required: it declares the Parts, Modules and planned concepts.`,
      });
    }
    // Without the curriculum map no cross-file check can run.
    return { report: buildReport(issues, files.length, null, options), index: null };
  }

  // --- Step 2: index -----------------------------------------------------------
  const index = buildIndex(curriculum, collisions, analogies, moduleFiles, issues);

  // --- Step 3: cross-file checks ------------------------------------------------
  for (const check of ALL_CHECKS) {
    issues.push(...check(index));
  }

  return { report: buildReport(issues, files.length, index, options), index };
}

/** Parse one file with a schema, turning Zod errors into readable issues. */
function parseWithSchema<T extends z.ZodType>(
  schema: T,
  file: RawFile,
  issues: Issue[],
): z.infer<T> | null {
  const result = schema.safeParse(file.data);
  if (result.success) return result.data;

  for (const zodIssue of result.error.issues) {
    issues.push({
      level: "error",
      code: "schema",
      message: `${describePath(file.data, zodIssue.path)}: ${zodIssue.message}`,
      file: file.path,
    });
  }
  return null;
}

/**
 * Turn a Zod path like ["concepts", 0, "analogy"] into
 * "concepts[0] (cosine-similarity).analogy", naming the item by its id when it has one.
 */
function describePath(data: unknown, path: PropertyKey[]): string {
  if (path.length === 0) return "(file root)";
  let out = "";
  let node: unknown = data;
  for (const key of path) {
    node = node != null && typeof node === "object" ? (node as Record<PropertyKey, unknown>)[key] : undefined;
    if (typeof key === "number") {
      out += `[${key}]`;
      const id = node != null && typeof node === "object" ? (node as { id?: unknown }).id : undefined;
      if (typeof id === "string") out += ` (${id})`;
    } else {
      out += out ? `.${String(key)}` : String(key);
    }
  }
  return out;
}

/** Collect everything into lookup maps, reporting duplicate ids as we go. */
function buildIndex(
  curriculum: CurriculumFile,
  collisions: CollisionsFile,
  analogies: AnalogiesFile | null,
  moduleFiles: Located<ModuleFile>[],
  issues: Issue[],
): ContentIndex {
  const duplicate = (kind: string, id: string, file?: string) =>
    issues.push({ level: "error", code: "duplicate-id", message: `Duplicate ${kind} id "${id}".`, file });

  const parts = new Map<string, CurriculumFile["parts"][number]>();
  for (const part of curriculum.parts) {
    if (parts.has(part.id)) duplicate("part", part.id, CURRICULUM_PATH);
    parts.set(part.id, part);
  }

  const modules = new Map<string, CurriculumFile["modules"][number]>();
  const plannedModuleOf = new Map<string, string>();
  const plannedIndex = new Map<string, number>();
  for (const mod of curriculum.modules) {
    if (modules.has(mod.id)) duplicate("module", mod.id, CURRICULUM_PATH);
    modules.set(mod.id, mod);
    mod.planned.forEach((conceptId, i) => {
      const other = plannedModuleOf.get(conceptId);
      if (other !== undefined) {
        issues.push({
          level: "error",
          code: "duplicate-id",
          message: `Concept "${conceptId}" is planned in both module "${other}" and module "${mod.id}".`,
          file: CURRICULUM_PATH,
        });
        return;
      }
      plannedModuleOf.set(conceptId, mod.id);
      plannedIndex.set(conceptId, i);
    });
  }

  const concepts = new Map<string, Located<ModuleFile["concepts"][number]>>();
  const lessons = new Map<string, Located<ModuleFile["lessons"][number]>>();
  const flashcards: ContentIndex["flashcards"] = [];
  const questions: ContentIndex["questions"] = [];
  // Flashcards and questions share one id space, because an Attempt refers to either.
  const promptIds = new Set<string>();

  for (const { value: mf, file } of moduleFiles) {
    for (const lesson of mf.lessons) {
      if (lessons.has(lesson.id)) duplicate("lesson", lesson.id, file);
      lessons.set(lesson.id, { value: lesson, file });
    }
    for (const concept of mf.concepts) {
      if (concepts.has(concept.id)) duplicate("concept", concept.id, file);
      concepts.set(concept.id, { value: concept, file });
    }
    for (const card of mf.flashcards) {
      if (promptIds.has(card.id)) duplicate("flashcard/question", card.id, file);
      promptIds.add(card.id);
      flashcards.push({ value: card, file });
    }
    for (const question of mf.questions) {
      if (promptIds.has(question.id)) duplicate("flashcard/question", question.id, file);
      promptIds.add(question.id);
      questions.push({ value: question, file });
    }
  }

  return {
    curriculum,
    collisions,
    analogies,
    moduleFiles,
    parts,
    modules,
    plannedModuleOf,
    plannedIndex,
    concepts,
    lessons,
    flashcards,
    questions,
  };
}

function buildReport(
  issues: Issue[],
  fileCount: number,
  index: ContentIndex | null,
  options: ValidateOptions,
): ValidationReport {
  if (options.strict) {
    for (const issue of issues) {
      if (issue.code === "planned-not-authored") issue.level = "error";
    }
  }
  const errors = issues.filter((i) => i.level === "error");
  const warnings = issues.filter((i) => i.level === "warning");
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      files: fileCount,
      concepts: index?.concepts.size ?? 0,
      flashcards: index?.flashcards.length ?? 0,
      questions: index?.questions.length ?? 0,
    },
  };
}
