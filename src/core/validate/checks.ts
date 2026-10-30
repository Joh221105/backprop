/**
 * Cross-file content checks. Each check is a pure function that reads the
 * ContentIndex and returns the issues it found.
 *
 * PRD "Validation" list, and where each item is checked:
 *   - Every file passes the schema ......................... index.ts (parseWithSchema)
 *   - Every referenced id exists ........................... checkReferences, checkModuleFiles, checkCurriculum
 *   - Prerequisites form no cycles ......................... checkPrerequisiteCycles
 *   - Prerequisites come earlier in curriculum order ....... checkCurriculumOrder
 *   - Minimum content counts per concept ................... checkMinimumContent
 *   - Hard concepts have both explanation layers ........... checkMinimumContent
 *   - Concepts with prerequisites have a bridge ............ checkMinimumContent
 *   - Every bridge points to an earlier concept ............ checkCurriculumOrder
 *   - Each MCQ has exactly one correct option .............. schema (a single correctIndex in 0..3) + checkChoiceQuestions
 *   - Option text is unique ................................ checkChoiceQuestions
 *   - No shared terms/aliases except declared collisions ... checkTermsAndCollisions
 *   - Collisions have different ids and a disambiguation ... checkTermsAndCollisions
 */
import type { Concept, Question } from "../../schema/content.ts";
import { normalizeTerm } from "../text.ts";
import type { ContentIndex, Issue } from "./types.ts";

type Check = (ix: ContentIndex) => Issue[];

const CURRICULUM = "curriculum.yaml";
const COLLISIONS = "collisions.yaml";

const error = (code: string, message: string, file?: string): Issue => ({ level: "error", code, message, file });
const warning = (code: string, message: string, file?: string): Issue => ({ level: "warning", code, message, file });

/** Is a concept id written, only planned in curriculum.yaml, or unknown (probably a typo)? */
function resolveConcept(ix: ContentIndex, id: string): "authored" | "planned" | "unknown" {
  if (ix.concepts.has(id)) return "authored";
  if (ix.plannedModuleOf.has(id)) return "planned";
  return "unknown";
}

// ---------------------------------------------------------------------------
// Curriculum map
// ---------------------------------------------------------------------------

/** Parts and modules reference each other correctly, and Part ordering has no loops. */
export const checkCurriculum: Check = (ix) => {
  const out: Issue[] = [];

  for (const part of ix.parts.values()) {
    for (const before of part.after) {
      if (!ix.parts.has(before)) {
        out.push(error("unknown-id", `Part "${part.id}" lists unknown part "${before}" in "after".`, CURRICULUM));
      }
    }
  }
  if (findPartCycle(ix)) {
    out.push(error("cycle", `Part "after" links form a loop: ${findPartCycle(ix)!.join(" -> ")}.`, CURRICULUM));
  }

  const moduleOrders = new Map<number, string>();
  for (const mod of ix.modules.values()) {
    if (!ix.parts.has(mod.partId)) {
      out.push(error("unknown-id", `Module "${mod.id}" belongs to unknown part "${mod.partId}".`, CURRICULUM));
    }
    const clash = moduleOrders.get(mod.order);
    if (clash) {
      out.push(error("duplicate-order", `Modules "${clash}" and "${mod.id}" both have order ${mod.order}.`, CURRICULUM));
    }
    moduleOrders.set(mod.order, mod.id);
  }
  return out;
};

function findPartCycle(ix: ContentIndex): string[] | null {
  const edges = new Map([...ix.parts.values()].map((p) => [p.id, p.after.filter((a) => ix.parts.has(a))]));
  return findCycle(edges);
}

// ---------------------------------------------------------------------------
// Module files: lessons and concepts are wired together correctly
// ---------------------------------------------------------------------------

export const checkModuleFiles: Check = (ix) => {
  const out: Issue[] = [];
  const seenModules = new Map<string, string>();

  for (const { value: mf, file } of ix.moduleFiles) {
    // The module must be declared in the curriculum map, and have only one file.
    if (!ix.modules.has(mf.moduleId)) {
      out.push(error("unknown-id", `moduleId "${mf.moduleId}" is not declared in ${CURRICULUM}.`, file));
    }
    const otherFile = seenModules.get(mf.moduleId);
    if (otherFile) {
      out.push(error("duplicate-id", `Module "${mf.moduleId}" is also defined in ${otherFile}.`, file));
    }
    seenModules.set(mf.moduleId, file);

    const conceptIdsHere = new Set(mf.concepts.map((c) => c.id));
    const lessonIdsHere = new Set(mf.lessons.map((l) => l.id));
    const lessonOf = new Map<string, string>(); // concept id -> lesson that lists it
    const lessonOrders = new Map<number, string>();

    for (const lesson of mf.lessons) {
      if (lesson.moduleId !== mf.moduleId) {
        out.push(error("wrong-module", `Lesson "${lesson.id}" says moduleId "${lesson.moduleId}" but is in the file for "${mf.moduleId}".`, file));
      }
      const clash = lessonOrders.get(lesson.order);
      if (clash) out.push(error("duplicate-order", `Lessons "${clash}" and "${lesson.id}" both have order ${lesson.order}.`, file));
      lessonOrders.set(lesson.order, lesson.id);

      if (lesson.conceptIds.length < 3 || lesson.conceptIds.length > 8) {
        out.push(warning("lesson-size", `Lesson "${lesson.id}" has ${lesson.conceptIds.length} concept(s); lessons should hold 3 to 8.`, file));
      }

      for (const conceptId of lesson.conceptIds) {
        if (!conceptIdsHere.has(conceptId)) {
          out.push(error("unknown-id", `Lesson "${lesson.id}" lists "${conceptId}", which is not a concept in this file.`, file));
        } else if (lessonOf.has(conceptId)) {
          out.push(error("duplicate-id", `Concept "${conceptId}" is listed in both lesson "${lessonOf.get(conceptId)}" and "${lesson.id}".`, file));
        } else {
          lessonOf.set(conceptId, lesson.id);
        }
      }
    }

    for (const concept of mf.concepts) {
      // lessonId must point at a lesson in this file that actually lists the concept.
      if (!lessonIdsHere.has(concept.lessonId)) {
        out.push(error("unknown-id", `Concept "${concept.id}" has lessonId "${concept.lessonId}", which is not a lesson in this file.`, file));
      } else if (lessonOf.get(concept.id) !== concept.lessonId) {
        out.push(error("wrong-lesson", `Concept "${concept.id}" says lessonId "${concept.lessonId}" but that lesson does not list it.`, file));
      }

      // The concept must be planned in this module in curriculum.yaml.
      const plannedIn = ix.plannedModuleOf.get(concept.id);
      if (plannedIn === undefined) {
        out.push(error("not-planned", `Concept "${concept.id}" is not in any module's "planned" list in ${CURRICULUM}. Add it there.`, file));
      } else if (plannedIn !== mf.moduleId) {
        out.push(error("wrong-module", `Concept "${concept.id}" is planned in module "${plannedIn}" but written in the file for "${mf.moduleId}".`, file));
      }
    }

    // Teaching order (lessons by order, then conceptIds) must follow the planned order,
    // so the planned list can stand in for concepts that are not written yet.
    const taught = [...mf.lessons]
      .sort((a, b) => a.order - b.order)
      .flatMap((l) => l.conceptIds)
      .filter((id) => ix.plannedModuleOf.get(id) === mf.moduleId);
    for (let i = 1; i < taught.length; i++) {
      const prev = taught[i - 1]!;
      const curr = taught[i]!;
      if (ix.plannedIndex.get(prev)! > ix.plannedIndex.get(curr)!) {
        out.push(error("planned-order-mismatch", `"${curr}" is taught after "${prev}" but planned before it in ${CURRICULUM}. Reorder one of them.`, file));
      }
    }
  }
  return out;
};

// ---------------------------------------------------------------------------
// References between concepts, cards, questions and collision groups
// ---------------------------------------------------------------------------

export const checkReferences: Check = (ix) => {
  const out: Issue[] = [];

  for (const { value: c, file } of ix.concepts.values()) {
    const notYetWritten = new Set<string>();
    const refs: Array<[string, string]> = [
      ...c.prerequisites.map((id): [string, string] => ["prerequisites", id]),
      ...c.related.map((id): [string, string] => ["related", id]),
      ...c.compareWith.map((id): [string, string] => ["compareWith", id]),
      ...c.bridges.map((b): [string, string] => ["bridges", b.conceptId]),
    ];
    for (const [field, id] of refs) {
      if (id === c.id) {
        out.push(error("self-reference", `Concept "${c.id}" refers to itself in ${field}.`, file));
        continue;
      }
      const status = resolveConcept(ix, id);
      if (status === "unknown") {
        out.push(error("unknown-id", `Concept "${c.id}" ${field} refers to unknown concept "${id}".`, file));
      } else if (status === "planned") {
        notYetWritten.add(id);
      }
    }
    if (notYetWritten.size > 0) {
      out.push(warning("planned-not-authored", `Concept "${c.id}" refers to concepts that are planned but not written yet: ${[...notYetWritten].join(", ")}.`, file));
    }
  }

  for (const { value: card, file } of ix.flashcards) {
    if (card.kind === "compare") {
      const [a, b] = card.pairIds;
      if (a === b) out.push(error("self-reference", `Compare card "${card.id}" compares "${a}" with itself.`, file));
      for (const id of card.pairIds) {
        const status = resolveConcept(ix, id);
        if (status === "unknown") out.push(error("unknown-id", `Compare card "${card.id}" refers to unknown concept "${id}".`, file));
        if (status === "planned") out.push(warning("planned-not-authored", `Compare card "${card.id}" refers to "${id}", which is planned but not written yet.`, file));
      }
    } else if (!ix.concepts.has(card.conceptId)) {
      out.push(error("unknown-id", `Flashcard "${card.id}" is for "${card.conceptId}", which is not a written concept.`, file));
    }
  }

  for (const { value: q, file } of ix.questions) {
    for (const id of q.conceptIds) {
      if (!ix.concepts.has(id)) {
        out.push(error("unknown-id", `Question "${q.id}" tests "${id}", which is not a written concept.`, file));
      }
    }
  }

  for (const group of ix.collisions.groups) {
    for (const id of group.conceptIds) {
      if (resolveConcept(ix, id) === "unknown") {
        out.push(error("unknown-id", `Collision group "${group.word}" lists unknown concept "${id}".`, COLLISIONS));
      }
    }
  }
  return out;
};

// ---------------------------------------------------------------------------
// Prerequisite cycles
// ---------------------------------------------------------------------------

export const checkPrerequisiteCycles: Check = (ix) => {
  const edges = new Map<string, string[]>();
  for (const { value: c } of ix.concepts.values()) {
    edges.set(c.id, c.prerequisites.filter((p) => ix.concepts.has(p)));
  }
  const cycle = findCycle(edges);
  if (!cycle) return [];
  const file = ix.concepts.get(cycle[0]!)?.file;
  return [error("cycle", `Prerequisites form a loop: ${cycle.join(" -> ")}.`, file)];
};

/**
 * Depth-first search for a loop in a directed graph. Returns the loop as a
 * list of ids that starts and ends at the same id, or null if there is none.
 */
function findCycle(edges: Map<string, string[]>): string[] | null {
  const DONE = 2;
  const IN_PROGRESS = 1;
  const mark = new Map<string, number>();
  const path: string[] = [];

  const visit = (node: string): string[] | null => {
    mark.set(node, IN_PROGRESS);
    path.push(node);
    for (const next of edges.get(node) ?? []) {
      if (mark.get(next) === IN_PROGRESS) {
        return [...path.slice(path.indexOf(next)), next];
      }
      if (mark.get(next) !== DONE) {
        const found = visit(next);
        if (found) return found;
      }
    }
    path.pop();
    mark.set(node, DONE);
    return null;
  };

  for (const node of edges.keys()) {
    if (!mark.has(node)) {
      const found = visit(node);
      if (found) return found;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Curriculum order: prerequisites and bridges must point backwards
// ---------------------------------------------------------------------------

/**
 * Concept A may build on concept B only if B comes earlier:
 *   - B is in an earlier Part that A's Part lists (transitively) in "after", or
 *   - B is in the same Part, in an earlier module, or
 *   - B is in the same module, earlier in its planned list.
 * Part 6 lists no earlier Parts, so its concepts may only build on Part 6.
 */
export const checkCurriculumOrder: Check = (ix) => {
  const out: Issue[] = [];
  const partsBefore = transitivePartsBefore(ix);

  for (const { value: c, file } of ix.concepts.values()) {
    const targets: Array<[string, string]> = [
      ...c.prerequisites.map((id): [string, string] => ["prerequisite", id]),
      ...c.bridges.map((b): [string, string] => ["bridge", b.conceptId]),
    ];
    for (const [kind, targetId] of targets) {
      const verdict = comesBefore(ix, partsBefore, targetId, c.id);
      if (verdict !== true && verdict !== null) {
        out.push(error(`order-${kind}`, `Concept "${c.id}" has ${kind} "${targetId}", but ${verdict}.`, file));
      }
    }
  }
  return out;
};

/** part id -> every part that must come before it (following "after" links). */
function transitivePartsBefore(ix: ContentIndex): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  for (const part of ix.parts.values()) {
    const seen = new Set<string>();
    const stack = [...part.after];
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (seen.has(id) || id === part.id) continue;
      seen.add(id);
      stack.push(...(ix.parts.get(id)?.after ?? []));
    }
    result.set(part.id, seen);
  }
  return result;
}

/**
 * true if `earlier` comes before `later`; a reason string if not;
 * null if it cannot be decided (an id is unknown, reported elsewhere).
 */
function comesBefore(
  ix: ContentIndex,
  partsBefore: Map<string, Set<string>>,
  earlier: string,
  later: string,
): true | string | null {
  const modA = ix.modules.get(ix.plannedModuleOf.get(earlier) ?? "");
  const modB = ix.modules.get(ix.plannedModuleOf.get(later) ?? "");
  if (!modA || !modB) return null;

  if (modA.partId !== modB.partId) {
    return partsBefore.get(modB.partId)?.has(modA.partId)
      ? true
      : `"${earlier}" is in part "${modA.partId}", which does not come before part "${modB.partId}"`;
  }
  if (modA.id !== modB.id) {
    return modA.order < modB.order
      ? true
      : `"${earlier}" is in module "${modA.id}" (order ${modA.order}), which is not before module "${modB.id}" (order ${modB.order})`;
  }
  return ix.plannedIndex.get(earlier)! < ix.plannedIndex.get(later)!
    ? true
    : `"${earlier}" is not earlier than "${later}" in module "${modA.id}"`;
}

// ---------------------------------------------------------------------------
// Minimum content per concept (PRD: Minimum content per concept)
// ---------------------------------------------------------------------------

export const checkMinimumContent: Check = (ix) => {
  const out: Issue[] = [];

  // Group questions and cards by the concept they belong to.
  const questionsFor = new Map<string, Question[]>();
  for (const { value: q } of ix.questions) {
    for (const id of q.conceptIds) {
      if (!questionsFor.has(id)) questionsFor.set(id, []);
      questionsFor.get(id)!.push(q);
    }
  }
  const singleCardCount = new Map<string, number>();
  const comparePairs = new Set<string>();
  for (const { value: card } of ix.flashcards) {
    if (card.kind === "compare") comparePairs.add(pairKey(card.pairIds[0], card.pairIds[1]));
    else singleCardCount.set(card.conceptId, (singleCardCount.get(card.conceptId) ?? 0) + 1);
  }

  for (const { value: c, file } of ix.concepts.values()) {
    const label = `Concept "${c.id}" (${c.core ? "core" : "glossary"})`;
    const qs = questionsFor.get(c.id) ?? [];
    const count = (pred: (q: Question) => boolean) => qs.filter(pred).length;

    const need = (code: string, what: string, found: number, min: number) => {
      if (found < min) out.push(error(code, `${label} needs at least ${min} ${what}, found ${found}.`, file));
    };

    need("min-flashcards", "flashcards (not counting compare cards)", singleCardCount.get(c.id) ?? 0, 2);
    need("min-mcq", "multiple-choice questions", count((q) => q.type === "mcq"), c.core ? 2 : 1);
    need("min-recall", "typed recall questions", count((q) => q.type === "recall_term" || q.type === "recall_definition"), 1);
    if (c.core) {
      need("min-explain", "explain questions", count((q) => q.type === "explain"), 1);
      if (!c.skipScenario) need("min-scenario", "scenario questions (or set skipScenario with a reason)", count((q) => q.type === "scenario"), 1);
    } else if (count((q) => q.type === "explain") > 0) {
      out.push(error("explain-on-glossary", `${label} has an explain question, but explain questions are for core concepts only.`, file));
    }

    // Exactly one MCQ is the inline Quick check.
    const quickChecks = qs.filter((q) => q.type === "mcq" && q.quickCheck);
    if (quickChecks.length !== 1) {
      out.push(error("quick-check", `${label} needs exactly 1 MCQ with quickCheck: true, found ${quickChecks.length}.`, file));
    }

    // Explanation layers.
    if (c.difficulty === "hard" && !c.simpleExplanation) {
      out.push(error("missing-layer", `Concept "${c.id}" is hard, so it needs a simpleExplanation as well as a deepExplanation.`, file));
    }
    if (c.difficulty === "basic" && c.simpleExplanation) {
      out.push(error("extra-layer", `Concept "${c.id}" is basic, so simpleExplanation must be null; put the explanation in deepExplanation.`, file));
    }

    // Bridges.
    if (c.prerequisites.length > 0 && c.bridges.length === 0) {
      out.push(error("missing-bridge", `Concept "${c.id}" has prerequisites but no "Builds on" bridge.`, file));
    }

    // A compare card for every compareWith link.
    for (const other of c.compareWith) {
      if (!comparePairs.has(pairKey(c.id, other))) {
        out.push(error("missing-compare-card", `Concept "${c.id}" compares with "${other}" but there is no compare card for the pair.`, file));
      }
    }
  }

  // A Quick check belongs to one concept page.
  for (const { value: q, file } of ix.questions) {
    if (q.type === "mcq" && q.quickCheck && q.conceptIds.length !== 1) {
      out.push(error("quick-check", `Quick check "${q.id}" must test exactly one concept.`, file));
    }
  }
  return out;
};

/** Order-independent key for a pair of concept ids. Matches the ReviewItem id format. */
export function pairKey(a: string, b: string): string {
  return `compare:${[a, b].sort().join("+")}`;
}

// ---------------------------------------------------------------------------
// Choice questions (MCQ and scenario)
// ---------------------------------------------------------------------------

export const checkChoiceQuestions: Check = (ix) => {
  const out: Issue[] = [];
  for (const { value: q, file } of ix.questions) {
    if (q.type !== "mcq" && q.type !== "scenario") continue;
    // Exactly one correct option: the schema allows a single correctIndex in 0..3
    // and exactly 4 options. Unique option text makes that one answer unambiguous.
    const seen = new Set<string>();
    for (const option of q.options) {
      const key = normalizeOptionText(option.text);
      if (seen.has(key)) {
        out.push(error("duplicate-option", `Question "${q.id}" has two options with the same text: "${option.text}".`, file));
      }
      seen.add(key);
    }
  }
  return out;
};

/**
 * Option text for duplicate checks: ignore case, spacing and trailing sentence
 * punctuation, but keep signs and symbols, so "-4" and "4" stay different.
 */
export function normalizeOptionText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,;:!?]+$/, "")
    .trim();
}

// ---------------------------------------------------------------------------
// Terms, aliases and declared collisions
// ---------------------------------------------------------------------------

export const checkTermsAndCollisions: Check = (ix) => {
  const out: Issue[] = [];

  /** True if one declared collision group contains all of these concepts. */
  const shareAGroup = (ids: string[]) =>
    ix.collisions.groups.some((g) => ids.every((id) => g.conceptIds.includes(id)));

  // normalized term or alias -> concepts that use it
  const usedBy = new Map<string, Set<string>>();
  const display = new Map<string, string>();
  for (const { value: c } of ix.concepts.values()) {
    for (const name of [c.term, ...c.aliases]) {
      const key = normalizeTerm(name);
      if (!usedBy.has(key)) usedBy.set(key, new Set());
      usedBy.get(key)!.add(c.id);
      display.set(key, name);
    }
  }
  for (const [key, ids] of usedBy) {
    if (ids.size < 2) continue;
    const list = [...ids];
    if (!shareAGroup(list)) {
      out.push(error("duplicate-term", `The term or alias "${display.get(key)}" is used by ${list.join(", ")}. Rename one, or declare them as a collision group in ${COLLISIONS}.`, ix.concepts.get(list[0]!)?.file));
    }
  }

  // Every written member of a collision group needs a disambiguation note
  // and a compare card pairing it with another member of the group.
  const compareCards = ix.flashcards.filter((f) => f.value.kind === "compare");
  for (const group of ix.collisions.groups) {
    for (const id of group.conceptIds) {
      const located = ix.concepts.get(id);
      if (!located) continue; // not written yet
      const c: Concept = located.value;
      if (!c.disambiguation) {
        out.push(error("missing-disambiguation", `Concept "${id}" is in the "${group.word}" collision group, so it needs a disambiguation note.`, located.file));
      }
      const covered = compareCards.some(({ value: card }) => {
        if (card.kind !== "compare") return false;
        const [a, b] = card.pairIds;
        const other = a === id ? b : b === id ? a : null;
        return other !== null && group.conceptIds.includes(other);
      });
      if (!covered) {
        out.push(error("collision-compare-missing", `Concept "${id}" is in the "${group.word}" collision group but no compare card pairs it with another meaning.`, located.file));
      }
    }
  }
  return out;
};

/** Every check, in the order they run. */
export const ALL_CHECKS: Check[] = [
  checkCurriculum,
  checkModuleFiles,
  checkReferences,
  checkPrerequisiteCycles,
  checkCurriculumOrder,
  checkMinimumContent,
  checkChoiceQuestions,
  checkTermsAndCollisions,
];
