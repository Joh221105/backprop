/** Types shared by the content validator. */
import type {
  AnalogiesFile,
  CollisionsFile,
  Concept,
  CurriculumFile,
  Flashcard,
  Lesson,
  Module,
  ModuleFile,
  Part,
  Question,
} from "../../schema/content.ts";

/** One content file after it has been read and parsed from YAML/JSON, but before schema checks. */
export interface RawFile {
  /** Path relative to the content root, with forward slashes, e.g. "modules/01-vectors.yaml". */
  path: string;
  data: unknown;
}

export interface Issue {
  level: "error" | "warning";
  /** Short machine-readable name of the rule, e.g. "unknown-id". */
  code: string;
  message: string;
  file?: string;
}

export interface ValidationReport {
  ok: boolean;
  errors: Issue[];
  warnings: Issue[];
  stats: { files: number; concepts: number; flashcards: number; questions: number };
}

export interface ValidateOptions {
  /**
   * Strict mode turns "planned but not authored yet" warnings into errors.
   * Use it once all content is written (final acceptance check).
   */
  strict?: boolean;
}

/** Something defined in a particular file, so issues can point at it. */
export interface Located<T> {
  value: T;
  file: string;
}

/**
 * Everything the checks need, built once from the schema-valid files.
 * Only files that passed the schema are included.
 */
export interface ContentIndex {
  curriculum: CurriculumFile;
  collisions: CollisionsFile;
  analogies: AnalogiesFile | null;
  moduleFiles: Located<ModuleFile>[];

  parts: Map<string, Part>;
  modules: Map<string, Module>;
  /** concept id -> module whose `planned` list contains it. */
  plannedModuleOf: Map<string, string>;
  /** concept id -> its index within that module's `planned` list. */
  plannedIndex: Map<string, number>;

  concepts: Map<string, Located<Concept>>;
  lessons: Map<string, Located<Lesson>>;
  flashcards: Located<Flashcard>[];
  questions: Located<Question>[];
}
