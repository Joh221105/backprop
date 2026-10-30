/**
 * Content schema: the shape of every file in content/.
 *
 * These Zod schemas are the single source of truth. TypeScript types are
 * inferred from them, and the validator parses every content file with them.
 *
 * Content is read-only, versioned data. Nothing here describes the learner's
 * progress; that lives in src/schema/progress.ts.
 */
import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared building blocks
// ---------------------------------------------------------------------------

/** Stable string id: lowercase kebab-case, e.g. "cosine-similarity". */
export const Id = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ids must be lowercase kebab-case, e.g. 'cosine-similarity'");
export type Id = z.infer<typeof Id>;

/** Non-empty text after trimming. Markdown and KaTeX ($...$) are allowed. */
const Text = z.string().trim().min(1, "must not be empty");

// ---------------------------------------------------------------------------
// Curriculum map: Parts and Modules (content/curriculum.yaml)
// ---------------------------------------------------------------------------

export const Part = z.strictObject({
  id: Id,
  title: Text,
  order: z.number().int().positive(),
  /**
   * Parts that must be studied before this one. Prerequisites may only point
   * into the same Part or a Part listed here (directly or transitively).
   * Example: Part 6 (computing foundations) has none, so it can be studied
   * at any time; Part 7 lists Parts 5 and 6.
   */
  after: z.array(Id).default([]),
});
export type Part = z.infer<typeof Part>;

export const Module = z.strictObject({
  id: Id,
  partId: Id,
  title: Text,
  order: z.number().int().positive(),
  summary: Text.optional(),
  /**
   * Every concept id this module will contain, in teaching order, whether it
   * has been written yet or not. Content arrives one Part at a time, so this
   * list lets the validator tell a typo ("unknown id") apart from a concept
   * that is simply not authored yet ("planned").
   */
  planned: z.array(Id).default([]),
});
export type Module = z.infer<typeof Module>;

export const CurriculumFile = z.strictObject({
  parts: z.array(Part).min(1),
  modules: z.array(Module).min(1),
});
export type CurriculumFile = z.infer<typeof CurriculumFile>;

// ---------------------------------------------------------------------------
// Term collisions (content/collisions.yaml)
// ---------------------------------------------------------------------------

/** One word with several meanings, each its own concept (PRD: Term collisions). */
export const CollisionGroup = z.strictObject({
  word: Text,
  conceptIds: z.array(Id).min(2),
});
export type CollisionGroup = z.infer<typeof CollisionGroup>;

export const CollisionsFile = z.strictObject({
  groups: z.array(CollisionGroup).default([]),
});
export type CollisionsFile = z.infer<typeof CollisionsFile>;

// ---------------------------------------------------------------------------
// Anchor analogies (content/analogies.json)
// ---------------------------------------------------------------------------

/** A running metaphor reused across modules (PRD: Recurring anchor analogies). */
export const AnchorAnalogy = z.strictObject({
  id: Id,
  name: Text,
  description: Text,
  /** Which ideas the metaphor covers, e.g. "memory hierarchy: hand, counter, fridge, warehouse". */
  mappings: z.array(Text).default([]),
});
export type AnchorAnalogy = z.infer<typeof AnchorAnalogy>;

export const AnalogiesFile = z.strictObject({
  anchors: z.array(AnchorAnalogy).default([]),
});
export type AnalogiesFile = z.infer<typeof AnalogiesFile>;

// ---------------------------------------------------------------------------
// Lessons and Concepts (content/modules/*.yaml)
// ---------------------------------------------------------------------------

export const Lesson = z.strictObject({
  id: Id,
  moduleId: Id,
  title: Text,
  order: z.number().int().positive(),
  conceptIds: z.array(Id).min(1),
});
export type Lesson = z.infer<typeof Lesson>;

/** How a new concept relates to an earlier one (PRD: Bridges to earlier concepts). */
export const BridgeRelation = z.enum(["extends", "fixes-flaw-in", "special-case-of", "contrasts"]);
export type BridgeRelation = z.infer<typeof BridgeRelation>;

export const Bridge = z.strictObject({
  conceptId: Id,
  relation: BridgeRelation,
  /** The "Builds on" sentence, e.g. "BM25 is TF-IDF with a cap on repetition." */
  sentence: Text,
});
export type Bridge = z.infer<typeof Bridge>;

export const Visual = z.strictObject({
  kind: z.enum(["diagram", "interactive", "formula"]),
  /** What to draw or build. For "formula", the KaTeX source. */
  spec: Text,
});
export type Visual = z.infer<typeof Visual>;

/** Fields shared by authored concepts and learner-added concepts. */
export const conceptShape = {
  id: Id,
  term: Text,
  aliases: z.array(Text).default([]),
  lessonId: Id,
  source: z.enum(["notes", "added"]),
  /** Core concepts get explain questions and more checks; glossary terms do not. */
  core: z.boolean(),
  difficulty: z.enum(["basic", "hard"]),
  prerequisites: z.array(Id).default([]),
  related: z.array(Id).default([]),
  compareWith: z.array(Id).default([]),
  /** 1 to 3 "Builds on" links. Required (at least 1) when there are prerequisites. */
  bridges: z.array(Bridge).max(3).default([]),
  /** At most two sentences, in plain words. */
  definition: Text,
  analogy: Text,
  /** Where the analogy breaks down, so it never becomes a misconception. */
  analogyLimit: Text,
  /** Hard concepts only: 3 to 5 sentences, no math. Null for basic concepts. */
  simpleExplanation: Text.nullable().default(null),
  /** Basic: the single explanation. Hard: the expandable In depth layer. Markdown + KaTeX. */
  deepExplanation: Text,
  example: Text,
  confusions: Text,
  visual: Visual.optional(),
  /** The learner's original note, unedited (from source-notes/). */
  notesOriginal: Text.nullable().optional(),
  /** Correction callout when the note is wrong (PRD: Accuracy corrections). */
  notesCorrection: Text.nullable().optional(),
  /** Required on every concept that belongs to a term-collision group. */
  disambiguation: Text.optional(),
  /**
   * Core concepts need a scenario question "where a choice exists". If no
   * sensible scenario exists, give the reason here instead.
   */
  skipScenario: Text.optional(),
};

export const Concept = z.strictObject(conceptShape);
export type Concept = z.infer<typeof Concept>;

// ---------------------------------------------------------------------------
// Flashcards
// ---------------------------------------------------------------------------

const cardText = { front: Text, back: Text };

/** A card about one concept. */
export const SingleFlashcard = z.strictObject({
  id: Id,
  kind: z.enum(["term_to_meaning", "meaning_to_term", "cloze"]),
  conceptId: Id,
  ...cardText,
});

/** A compare card for a confusable pair. Each pair is its own scheduled item. */
export const CompareFlashcard = z.strictObject({
  id: Id,
  kind: z.literal("compare"),
  pairIds: z.tuple([Id, Id]),
  ...cardText,
});

export const Flashcard = z.discriminatedUnion("kind", [SingleFlashcard, CompareFlashcard]);
export type Flashcard = z.infer<typeof Flashcard>;

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

/** One answer option, with its own explanation of why it is right or wrong here. */
export const QuestionOption = z.strictObject({
  text: Text,
  explanation: Text,
});

const questionBase = {
  id: Id,
  /** Concepts this question tests. It counts toward each one's minimums. */
  conceptIds: z.array(Id).min(1),
  prompt: Text,
};

/** Shared by multiple choice and scenario: pick 1 of 4. */
const choiceFields = {
  options: z.array(QuestionOption).length(4, "choice questions have exactly 4 options"),
  correctIndex: z.number().int().min(0).max(3),
};

export const McqQuestion = z.strictObject({
  ...questionBase,
  type: z.literal("mcq"),
  ...choiceFields,
  /** Exactly one MCQ per concept is the inline Quick check on its page. */
  quickCheck: z.boolean().default(false),
});

export const ScenarioQuestion = z.strictObject({
  ...questionBase,
  type: z.literal("scenario"),
  ...choiceFields,
});

/** Show a definition, type the term. Term and aliases are always accepted. */
export const RecallTermQuestion = z.strictObject({
  ...questionBase,
  type: z.literal("recall_term"),
  /** Extra accepted spellings beyond the concept's term and aliases. */
  acceptedAnswers: z.array(Text).default([]),
});

/** Show a term, type a short definition. Self-graded against the model answer. */
export const RecallDefinitionQuestion = z.strictObject({
  ...questionBase,
  type: z.literal("recall_definition"),
  modelAnswer: Text,
});

/** Explain in your own words. Self-graded with a 3 to 5 point rubric. */
export const ExplainQuestion = z.strictObject({
  ...questionBase,
  type: z.literal("explain"),
  modelAnswer: Text,
  rubric: z.array(Text).min(3).max(5),
});

export const Question = z.discriminatedUnion("type", [
  McqQuestion,
  ScenarioQuestion,
  RecallTermQuestion,
  RecallDefinitionQuestion,
  ExplainQuestion,
]);
export type Question = z.infer<typeof Question>;

// ---------------------------------------------------------------------------
// Module file: one per module, holding its lessons, concepts, cards, questions
// ---------------------------------------------------------------------------

export const ModuleFile = z.strictObject({
  /** Must match a module declared in content/curriculum.yaml. */
  moduleId: Id,
  lessons: z.array(Lesson).default([]),
  concepts: z.array(Concept).default([]),
  flashcards: z.array(Flashcard).default([]),
  questions: z.array(Question).default([]),
});
export type ModuleFile = z.infer<typeof ModuleFile>;
