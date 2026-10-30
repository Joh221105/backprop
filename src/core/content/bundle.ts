/**
 * The content bundle: everything the app needs from content/, flattened into
 * one JSON-friendly object, already in curriculum order.
 *
 * The server builds it once at startup from the validated content index and
 * sends it to the browser. Nothing in here is learner data.
 */
import type {
  AnchorAnalogy,
  CollisionGroup,
  Concept,
  Flashcard,
  Lesson,
  Module,
  Part,
  Question,
} from "../../schema/content.ts";
import type { ContentIndex } from "../validate/types.ts";

/**
 * A concept plus where it sits in the curriculum. Learner-added concepts are
 * merged in at runtime with source "user-added", no lesson, and possibly no module.
 */
export interface BundleConcept extends Omit<Concept, "source" | "lessonId"> {
  source: Concept["source"] | "user-added";
  lessonId: string | null;
  moduleId: string;
  partId: string;
  /** Position in the whole curriculum (0 = first authored concept). */
  position: number;
}

export interface BundleModule extends Module {
  /** Authored lessons, in order. Empty while the module is not written yet. */
  lessonIds: string[];
}

export interface ContentBundle {
  parts: Part[];
  modules: BundleModule[];
  /** Authored lessons in curriculum order. */
  lessons: Lesson[];
  /** Authored concept ids in curriculum order. */
  conceptOrder: string[];
  concepts: Record<string, BundleConcept>;
  flashcards: Flashcard[];
  questions: Question[];
  collisions: CollisionGroup[];
  analogies: AnchorAnalogy[];
  /** Every planned concept id (written or not) -> its module id. */
  plannedModuleOf: Record<string, string>;
}

/** Flatten a validated content index into a bundle. */
export function buildContentBundle(index: ContentIndex): ContentBundle {
  const parts = [...index.parts.values()].sort((a, b) => a.order - b.order);
  const partOrder = new Map(parts.map((p) => [p.id, p.order]));
  const modules = [...index.modules.values()].sort(
    (a, b) => (partOrder.get(a.partId) ?? 0) - (partOrder.get(b.partId) ?? 0) || a.order - b.order,
  );

  const lessons: Lesson[] = [];
  const conceptOrder: string[] = [];
  const concepts: Record<string, BundleConcept> = {};
  const bundleModules: BundleModule[] = [];

  for (const mod of modules) {
    const moduleLessons = [...index.lessons.values()]
      .map((l) => l.value)
      .filter((l) => l.moduleId === mod.id)
      .sort((a, b) => a.order - b.order);
    bundleModules.push({ ...mod, lessonIds: moduleLessons.map((l) => l.id) });

    for (const lesson of moduleLessons) {
      lessons.push(lesson);
      for (const conceptId of lesson.conceptIds) {
        const located = index.concepts.get(conceptId);
        if (!located) continue;
        concepts[conceptId] = {
          ...located.value,
          moduleId: mod.id,
          partId: mod.partId,
          position: conceptOrder.length,
        };
        conceptOrder.push(conceptId);
      }
    }
  }

  return {
    parts,
    modules: bundleModules,
    lessons,
    conceptOrder,
    concepts,
    flashcards: index.flashcards.map((f) => f.value),
    questions: index.questions.map((q) => q.value),
    collisions: index.collisions.groups,
    analogies: index.analogies?.anchors ?? [],
    plannedModuleOf: Object.fromEntries(index.plannedModuleOf),
  };
}
