/**
 * End-of-lesson check (PRD: Lesson flow): 5 to 8 questions covering this
 * lesson's concepts plus 1 or 2 concepts from earlier lessons (interleaving).
 *
 * Quick-check MCQs were already answered on the concept pages, so other
 * questions are preferred. The order is shuffled with a seed so the same
 * session shows the same check, but different sessions vary.
 */
import type { Question } from "../../schema/content.ts";
import type { ContentBundle } from "../content/bundle.ts";
import { SUPPORTED_QUESTION_TYPES } from "../content/lookup.ts";

export const CHECK_MIN = 5;
export const CHECK_MAX = 8;

export interface LessonCheckInput {
  bundle: ContentBundle;
  lessonId: string;
  /** Concepts the learner has already learned (from earlier lessons). */
  learnedConceptIds: Set<string>;
  seed: number;
}

export function buildLessonCheck({ bundle, lessonId, learnedConceptIds, seed }: LessonCheckInput): Question[] {
  const lesson = bundle.lessons.find((l) => l.id === lessonId);
  if (!lesson) return [];
  const random = seededRandom(seed);
  const usable = (q: Question) => SUPPORTED_QUESTION_TYPES.has(q.type);
  const lessonConcepts = new Set(lesson.conceptIds);

  const isQuickCheck = (q: Question) => q.type === "mcq" && q.quickCheck;
  const questionsFor = (conceptId: string, quick: boolean) =>
    shuffle(
      bundle.questions.filter((q) => usable(q) && q.conceptIds.includes(conceptId) && isQuickCheck(q) === quick),
      random,
    );

  // 1-2 earlier concepts, chosen from learned concepts in earlier lessons.
  // Their quick checks are fine here: they were answered in an earlier lesson.
  const earlier = shuffle(
    [...learnedConceptIds].filter((id) => !lessonConcepts.has(id) && bundle.concepts[id]),
    random,
  ).slice(0, 2);
  const earlierQuestions = earlier.flatMap((id) => [...questionsFor(id, false), ...questionsFor(id, true)].slice(0, 1));

  const picked: Question[] = [];
  const pickedIds = new Set(earlierQuestions.map((q) => q.id));
  /** Take questions round-robin across the lesson's concepts until `limit` is reached. */
  const fill = (pools: Question[][], limit: number) => {
    for (let round = 0; picked.length < limit && pools.some((p) => p.length > round); round++) {
      for (const pool of pools) {
        const q = pool[round];
        if (q && !pickedIds.has(q.id) && picked.length < limit) {
          picked.push(q);
          pickedIds.add(q.id);
        }
      }
    }
  };

  // Fresh questions first, up to the maximum; this lesson's quick checks (just
  // answered on the concept pages) only top the check up to the minimum.
  const lessonSlots = CHECK_MAX - earlierQuestions.length;
  fill(lesson.conceptIds.map((id) => questionsFor(id, false)), lessonSlots);
  fill(lesson.conceptIds.map((id) => questionsFor(id, true)), Math.max(0, CHECK_MIN - earlierQuestions.length));

  return shuffle([...picked, ...earlierQuestions], random);
}

/** Small deterministic PRNG (mulberry32), so a seed reproduces the same order. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle into a new array. */
export function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
