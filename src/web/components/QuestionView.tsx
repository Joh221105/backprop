/**
 * Shows any question type and reports the outcome once the learner has
 * answered (PRD: Knowledge checks):
 *   - Multiple choice / scenario: automatic.
 *   - Typed recall (term): automatic with tolerant matching; a near miss asks
 *     the learner to confirm ("Hard") or not ("Again").
 *   - Typed recall (definition): self-graded against the model answer.
 *   - Explain in your own words: self-graded with the rubric checklist.
 * The parent decides what to do with the outcome (save it, or show rating buttons).
 */
import { useState } from "react";
import type { Question } from "../../schema/content.ts";
import type { Rating } from "../../schema/progress.ts";
import { matchTypedAnswer, type MatchResult, suggestRecallRating, suggestRubricRating } from "../../core/matching.ts";
import type { AutoResult } from "../../core/review/rating.ts";
import { useApp } from "../state.tsx";
import { ChoiceQuestion } from "./ChoiceQuestion.tsx";
import { FlagButton } from "./FlagButton.tsx";
import { Markdown } from "./Markdown.tsx";

export interface QuestionOutcome {
  response: unknown;
  autoResult: AutoResult;
  /** Suggested rating, or null when the learner must choose (definition recall). */
  suggested: Rating | null;
  /** True when the learner grades themselves; the parent must then show rating buttons. */
  selfGraded: boolean;
}

interface Props {
  question: Question;
  onDone: (outcome: QuestionOutcome) => void;
  keyboard?: boolean;
  skipLinks?: string[];
}

export function QuestionView({ question, onDone, keyboard = true, skipLinks }: Props) {
  const [answered, setAnswered] = useState(false);
  const done = (outcome: QuestionOutcome) => {
    setAnswered(true);
    onDone(outcome);
  };

  let body;
  switch (question.type) {
    case "mcq":
    case "scenario":
      body = (
        <ChoiceQuestion
          question={question}
          keyboard={keyboard && !answered}
          skipLinks={skipLinks}
          onCommit={(r) =>
            done({
              response: { chosenIndex: r.chosenIndex },
              autoResult: r.correct ? "correct" : "wrong",
              suggested: r.correct ? "good" : "again",
              selfGraded: false,
            })
          }
        />
      );
      break;
    case "recall_term":
      body = <RecallTerm question={question} onDone={done} />;
      break;
    case "recall_definition":
      body = <WrittenAnswer question={question} onDone={done} />;
      break;
    case "explain":
      body = <WrittenAnswer question={question} onDone={done} />;
      break;
  }

  return (
    <div>
      {body}
      {answered && <FlagButton targetId={question.id} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Typed recall of a term
// ---------------------------------------------------------------------------

function RecallTerm({ question, onDone }: { question: Extract<Question, { type: "recall_term" }>; onDone: (o: QuestionOutcome) => void }) {
  const { content } = useApp();
  const concept = content.concepts[question.conceptIds[0]!];
  const accepted = [concept?.term ?? "", ...(concept?.aliases ?? []), ...question.acceptedAnswers].filter(Boolean);
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<MatchResult | null>(null);
  const [finished, setFinished] = useState(false);

  const finish = (confirmedFuzzy: boolean) => {
    if (!result || finished) return;
    setFinished(true);
    const rating = suggestRecallRating(result, confirmedFuzzy);
    onDone({
      response: { typed, match: result.kind, confirmedFuzzy },
      autoResult: result.kind === "exact" ? "correct" : result.kind === "fuzzy" && confirmedFuzzy ? "fuzzy" : "wrong",
      suggested: rating,
      selfGraded: false,
    });
  };

  const submit = () => {
    if (result || !typed.trim()) return;
    const r = matchTypedAnswer(typed, accepted);
    setResult(r);
    if (r.kind !== "fuzzy") {
      // Exact and wrong answers need no confirmation.
      setFinished(true);
      onDone({
        response: { typed, match: r.kind },
        autoResult: r.kind === "exact" ? "correct" : "wrong",
        suggested: suggestRecallRating(r, false),
        selfGraded: false,
      });
    }
  };

  return (
    <div className="question">
      <div className="question-kind">Type the term</div>
      <div className="question-prompt">
        <Markdown text={question.prompt} noLinks />
      </div>
      <form
        className="recall-form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="sr-only" htmlFor={`recall-${question.id}`}>Your answer</label>
        <input
          id={`recall-${question.id}`}
          type="text"
          className="text-input"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          disabled={!!result}
          autoComplete="off"
          spellCheck={false}
          autoFocus
        />
        {!result && (
          <button className="button primary" type="submit" disabled={!typed.trim()}>
            Check answer <kbd>Enter</kbd>
          </button>
        )}
      </form>
      {result?.kind === "exact" && (
        <p className="verdict good" role="status">Correct: {concept?.term}.</p>
      )}
      {result?.kind === "wrong" && (
        <p className="verdict bad" role="status">
          Not quite. The answer is <strong>{concept?.term}</strong>
          {concept && concept.aliases.length > 0 && <> (also: {concept.aliases.join(", ")})</>}.
        </p>
      )}
      {result?.kind === "fuzzy" && (
        <div className="callout info" role="status">
          <p>
            Close: the answer is <strong>{result.matched}</strong>. Is that what you meant?
          </p>
          {!finished && (
            <div className="button-row">
              <button className="button primary" onClick={() => finish(true)} autoFocus>
                Yes, I meant that
              </button>
              <button className="button" onClick={() => finish(false)}>
                No, I didn't know it
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Written answers: definition recall and explain-in-your-own-words
// ---------------------------------------------------------------------------

function WrittenAnswer({
  question,
  onDone,
}: {
  question: Extract<Question, { type: "recall_definition" | "explain" }>;
  onDone: (o: QuestionOutcome) => void;
}) {
  const isExplain = question.type === "explain";
  const rubric = isExplain ? question.rubric : [];
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [ticked, setTicked] = useState<boolean[]>(() => rubric.map(() => false));
  const [finished, setFinished] = useState(false);

  const finishExplain = () => {
    if (finished) return;
    setFinished(true);
    const count = ticked.filter(Boolean).length;
    onDone({
      response: { text, ticked },
      autoResult: "self-graded",
      suggested: suggestRubricRating(count, rubric.length),
      selfGraded: true,
    });
  };

  const reveal = () => {
    setRevealed(true);
    if (!isExplain) {
      setFinished(true);
      onDone({ response: { text }, autoResult: "self-graded", suggested: null, selfGraded: true });
    }
  };

  return (
    <div className="question">
      <div className="question-kind">{isExplain ? "Explain in your own words" : "Write the definition"}</div>
      <div className="question-prompt">
        <Markdown text={question.prompt} noLinks />
      </div>
      <label className="sr-only" htmlFor={`written-${question.id}`}>Your answer</label>
      <textarea
        id={`written-${question.id}`}
        className="text-area"
        rows={isExplain ? 5 : 3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={revealed}
        placeholder={isExplain ? "Write 2 to 5 sentences." : "Write a short definition."}
        autoFocus
      />
      {!revealed && (
        <div className="button-row">
          <button className="button primary" onClick={reveal} disabled={!text.trim()}>
            {isExplain ? "Compare with the model answer" : "Show the model answer"}
          </button>
          {!text.trim() && <span className="muted small">Write your answer first.</span>}
        </div>
      )}
      {revealed && (
        <div className="model-answer">
          <h3>Model answer</h3>
          <Markdown text={question.modelAnswer} />
          {isExplain ? (
            <fieldset className="rubric" disabled={finished}>
              <legend>Tick each point your answer covered</legend>
              {rubric.map((point, i) => (
                <label key={i} className="rubric-point">
                  <input
                    type="checkbox"
                    checked={ticked[i]}
                    onChange={(e) => setTicked((t) => t.map((v, j) => (j === i ? e.target.checked : v)))}
                  />
                  <Markdown text={point} inline noLinks />
                </label>
              ))}
              {!finished && (
                <button type="button" className="button primary" onClick={finishExplain}>
                  Done: {ticked.filter(Boolean).length} of {rubric.length} covered
                </button>
              )}
            </fieldset>
          ) : (
            <p className="muted small">Compare it with yours, then rate how well you knew it.</p>
          )}
        </div>
      )}
    </div>
  );
}
