/**
 * Lesson flow (PRD: Lesson flow).
 *   Steps 0..n-1: one concept per step, with Back/Next and a progress bar.
 *                 Next unlocks once the concept's quick check is answered.
 *   Step n:       the end-of-lesson check (5-8 questions, incl. 1-2 earlier
 *                 concepts). Finishing it completes the lesson, which puts
 *                 the lesson's concepts into the review queue.
 * A score under 80% suggests rereading the missed concepts but never blocks.
 */
import { useMemo, useRef, useState } from "react";
import type { Question } from "../../schema/content.ts";
import type { Rating, ReviewItem } from "../../schema/progress.ts";
import { buildLessonCheck } from "../../core/review/lesson-check.ts";
import { suggestChoiceRating } from "../../core/review/rating.ts";
import type { ChoiceResult } from "../components/ChoiceQuestion.tsx";
import { ConceptLink, ConceptView } from "../components/ConceptView.tsx";
import { QuestionView, type QuestionOutcome } from "../components/QuestionView.tsx";
import { RatingButtons } from "../components/RatingButtons.tsx";
import { formatFromNow } from "../hooks.ts";
import { href, navigate } from "../router.ts";
import { useApp } from "../state.tsx";

const PASS_MARK = 0.8;

export function LessonPage({ lessonId, step }: { lessonId: string; step: number }) {
  const app = useApp();
  const { content, items, completedLessons } = app;
  const lesson = content.lessons.find((l) => l.id === lessonId);
  // Quick checks answered during this visit (kept while moving between steps).
  const [answered, setAnswered] = useState<Set<string>>(new Set());

  if (!lesson) {
    return (
      <div className="page">
        <h1>Lesson not found</h1>
        <a href={href.dashboard()}>Go home</a>
      </div>
    );
  }

  const total = lesson.conceptIds.length;
  const current = Math.min(Math.max(step, 0), total);
  const conceptId = lesson.conceptIds[current];
  const mod = content.modules.find((m) => m.id === lesson.moduleId)!;
  const alreadyDone = completedLessons.has(lessonId);
  const canAdvance = !conceptId || answered.has(conceptId) || alreadyDone || !hasQuickCheck(content.questions, conceptId);

  // Soft warning: prerequisites from outside this lesson that are not learned yet.
  const missingPrereqs = [
    ...new Set(
      lesson.conceptIds
        .flatMap((id) => content.concepts[id]?.prerequisites ?? [])
        .filter((p) => !lesson.conceptIds.includes(p) && content.concepts[p] && !items.has(p)),
    ),
  ];

  return (
    <div className="page lesson">
      <header className="lesson-header">
        <p className="eyebrow">
          Module {mod.order}: {mod.title}
        </p>
        <h1 className="lesson-title">{lesson.title}</h1>
        <div
          className="progress"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={total + 1}
          aria-valuenow={current + 1}
          aria-valuetext={current < total ? `Concept ${current + 1} of ${total}` : "End-of-lesson check"}
        >
          <div className="progress-fill" style={{ width: `${((current + 1) / (total + 1)) * 100}%` }} />
        </div>
        <p className="muted small">{current < total ? `Concept ${current + 1} of ${total}` : "End-of-lesson check"}</p>
      </header>

      {current === 0 && missingPrereqs.length > 0 && (
        <div className="callout warning" role="note">
          <strong>Heads up:</strong> this lesson builds on concepts you haven't learned yet:{" "}
          {missingPrereqs.map((p, i) => (
            <span key={p}>
              {i > 0 && ", "}
              <ConceptLink id={p} />
            </span>
          ))}
          . You can carry on anyway.
        </div>
      )}

      {conceptId ? (
        <>
          <ConceptView
            key={conceptId}
            conceptId={conceptId}
            showModule={false}
            onQuickCheck={(question, result) => {
              setAnswered((prev) => new Set(prev).add(conceptId));
              void recordChoice(app, question, result, "quick-check", conceptId);
            }}
          />
          <nav className="lesson-nav" aria-label="Lesson navigation">
            <button className="button" disabled={current === 0} onClick={() => navigate(href.lesson(lessonId, current - 1))}>
              Back
            </button>
            <button className="button primary" disabled={!canAdvance} onClick={() => navigate(href.lesson(lessonId, current + 1))}>
              {current === total - 1 ? "Go to lesson check" : "Next"}
            </button>
            {!canAdvance && <span className="muted small">Answer the quick check to continue.</span>}
          </nav>
        </>
      ) : (
        <LessonCheck lessonId={lessonId} onBack={() => navigate(href.lesson(lessonId, total - 1))} />
      )}
    </div>
  );
}

function hasQuickCheck(questions: Question[], conceptId: string) {
  return questions.some((q) => q.type === "mcq" && q.quickCheck && q.conceptIds.includes(conceptId));
}

function recordChoice(
  app: ReturnType<typeof useApp>,
  question: Question,
  result: ChoiceResult,
  context: "quick-check",
  conceptId: string,
) {
  return app.answer({
    promptId: question.id,
    conceptId,
    context,
    response: { chosenIndex: result.chosenIndex },
    autoResult: result.correct ? "correct" : "wrong",
    rating: suggestChoiceRating(result.correct),
  });
}

// ---------------------------------------------------------------------------
// End-of-lesson check
// ---------------------------------------------------------------------------

function LessonCheck({ lessonId, onBack }: { lessonId: string; onBack: () => void }) {
  const app = useApp();
  const { content, items } = app;
  const lesson = content.lessons.find((l) => l.id === lessonId)!;

  // Build the check once per visit: learned concepts from other lessons provide the interleaved questions.
  const [seed] = useState(() => Date.now());
  const questions = useMemo(
    () =>
      buildLessonCheck({
        bundle: content,
        lessonId,
        learnedConceptIds: new Set([...items.keys()].filter((id) => content.concepts[id] && !lesson.conceptIds.includes(id))),
        seed,
      }),
    // Only rebuild if the lesson changes, not on every progress update.
    [lessonId, seed],
  );

  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Array<{ question: Question; correct: boolean }>>([]);
  const [finished, setFinished] = useState<{ score: number; created: ReviewItem[] } | null>(null);
  const [saving, setSaving] = useState(false);
  // A self-graded answer (definition or explain) waiting for the learner's rating.
  const [selfGrade, setSelfGrade] = useState<QuestionOutcome | null>(null);
  // Answers still being saved; completing the lesson waits for them so their ratings count.
  const pending = useRef<Promise<unknown>[]>([]);
  const question = questions[index];
  const answeredCurrent = results.length > index;

  const finish = async (all: typeof results) => {
    setSaving(true);
    await Promise.allSettled(pending.current);
    const score = all.length ? all.filter((r) => r.correct).length / all.length : 1;
    const created = await app.completeLesson(lessonId, score).finally(() => setSaving(false));
    setFinished({ score, created });
  };

  if (finished) return <LessonResult lessonId={lessonId} results={results} {...finished} />;

  if (!question) {
    return (
      <section className="lesson-check">
        <h2>Lesson check</h2>
        <p>No check questions are available for this lesson.</p>
        <button className="button primary" disabled={saving} onClick={() => finish([])}>
          Finish lesson
        </button>
      </section>
    );
  }

  const isLast = index === questions.length - 1;

  /** Save the rating for every concept the question tests, and count it for the score. */
  const record = (outcome: QuestionOutcome, rating: Rating) => {
    setResults((prev) => [...prev, { question, correct: rating !== "again" }]);
    for (const conceptId of question.conceptIds) {
      pending.current.push(
        app.answer({
          promptId: question.id,
          conceptId,
          context: "lesson-check",
          response: outcome.response,
          autoResult: outcome.autoResult,
          rating,
        }),
      );
    }
  };

  return (
    <section className="lesson-check" aria-labelledby="check-title">
      <h2 id="check-title">
        Lesson check <span className="muted small">Question {index + 1} of {questions.length}</span>
      </h2>
      <QuestionView
        key={question.id}
        question={question}
        onDone={(outcome) => {
          // Automatic grades are saved straight away; self-graded answers wait for a rating.
          if (outcome.selfGraded) setSelfGrade(outcome);
          else record(outcome, outcome.suggested ?? "again");
        }}
      />
      {selfGrade && !answeredCurrent && (
        <RatingButtons
          suggested={selfGrade.suggested ?? undefined}
          onRate={(rating) => {
            record(selfGrade, rating);
            setSelfGrade(null);
          }}
        />
      )}
      <div className="lesson-nav">
        {index === 0 && (
          <button className="button" onClick={onBack}>
            Back to concepts
          </button>
        )}
        {answeredCurrent && (
          <button
            className="button primary"
            disabled={saving}
            onClick={() => (isLast ? finish(results) : setIndex(index + 1))}
            autoFocus
          >
            {isLast ? "Finish lesson" : "Next question"}
          </button>
        )}
      </div>
    </section>
  );
}

function LessonResult({
  lessonId,
  results,
  score,
  created,
}: {
  lessonId: string;
  results: Array<{ question: Question; correct: boolean }>;
  score: number;
  created: ReviewItem[];
}) {
  const app = useApp();
  const { content } = app;
  const missed = [...new Set(results.filter((r) => !r.correct).flatMap((r) => r.question.conceptIds))];
  const lessonIndex = content.lessons.findIndex((l) => l.id === lessonId);
  const next = content.lessons[lessonIndex + 1];
  const createdConcepts = created.filter((i) => !i.itemId.startsWith("compare:"));
  const createdPairs = created.length - createdConcepts.length;
  const firstConceptDue = createdConcepts.map((i) => i.due).sort()[0];

  return (
    <section className="lesson-result" aria-labelledby="result-title">
      <h2 id="result-title">Lesson complete</h2>
      <p className="score">
        You scored <strong>{Math.round(score * 100)}%</strong> on the lesson check.
      </p>
      {score < PASS_MARK && missed.length > 0 && (
        <div className="callout warning" role="note">
          <p>Worth a reread before moving on (optional):</p>
          <ul>
            {missed.map((id) => (
              <li key={id}>
                <ConceptLink id={id} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {created.length > 0 ? (
        <p>
          {createdConcepts.length > 0 && (
            <>
              {createdConcepts.length} concept{createdConcepts.length === 1 ? "" : "s"} added to your reviews
              {firstConceptDue && <>; the first review is due {formatFromNow(firstConceptDue, app.now())}</>}.{" "}
            </>
          )}
          {createdPairs > 0 && (
            <>
              {createdPairs} compare pair{createdPairs === 1 ? " is" : "s are"} ready to review now.
            </>
          )}
        </p>
      ) : (
        <p className="muted">These concepts were already in your reviews.</p>
      )}
      <div className="button-row">
        {next && (
          <a className="button primary" href={href.lesson(next.id)}>
            Next lesson: {next.title}
          </a>
        )}
        <a className="button" href={href.dashboard()}>
          Back to home
        </a>
      </div>
    </section>
  );
}
